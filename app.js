/* =========================================================
   QUYNH HANZII WORLD
   COMPLETE APP.JS
   SUPABASE + AUTHENTICATION + DASHBOARD
   STUDENTS + COURSES + CLASSES + SCHEDULES
   ASSIGNMENTS + MATERIALS + SUBMISSIONS
   WEBSITE CONTENT MANAGEMENT
========================================================= */


/* =========================================================
   1. SUPABASE CONFIGURATION
========================================================= */

const SUPABASE_URL = "https://auhbjqdvfmyjllqqnmbf.supabase.co";

const SUPABASE_ANON_KEY =
  "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

const STORAGE_BUCKET = "quynh-hanzii-files";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);


/* =========================================================
   2. GLOBAL VARIABLES
========================================================= */

let currentUser = null;
let currentProfile = null;

let allStudents = [];
let allCourses = [];
let allClasses = [];
let allSchedules = [];
let allWebsiteContent = [];

let allAssignments = [];
let allMaterials = [];
let allSubmissions = [];

let studentClassIds = [];

let currentDashboardPage = "overview";
let currentAuthMode = "login";


/* =========================================================
   3. BASIC HELPERS
========================================================= */

const $ = id => document.getElementById(id);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value ?? "";
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("vi-VN");
}

function formatDateTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("vi-VN");
}

function formatTime(value) {
  if (!value) return "—";
  return String(value).slice(0, 5);
}

function safeUrl(value) {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (["https:", "http:"].includes(url.protocol)) {
      return url.href;
    }
  } catch (_) {
    return "";
  }

  return "";
}

function friendlyError(error) {
  const message = error?.message || "Đã xảy ra lỗi.";

  if (message.includes("Invalid login credentials")) {
    return "Email hoặc mật khẩu không chính xác.";
  }

  if (message.includes("User already registered")) {
    return "Email này đã được đăng ký.";
  }

  if (
    message.includes("row-level security") ||
    message.includes("permission denied")
  ) {
    return "Bạn chưa được cấp quyền thực hiện thao tác này. Hãy kiểm tra quyền truy cập Supabase.";
  }

  if (message.includes("duplicate key")) {
    return "Dữ liệu này đã tồn tại.";
  }

  if (message.includes("Bucket not found")) {
    return "Không tìm thấy kho lưu trữ tệp trên Supabase.";
  }

  if (message.includes("The resource already exists")) {
    return "Tệp này đã tồn tại.";
  }

  return message;
}

function showMessage(message, type = "info") {
  const box = $("modalMessage");

  if (!box) {
    alert(message);
    return;
  }

  box.textContent = message;
  box.className = "modal-message " + type;
}

function clearMessage() {
  const box = $("modalMessage");

  if (box) {
    box.textContent = "";
    box.className = "modal-message";
  }
}

function isTeacher() {
  return ["teacher", "admin"].includes(
    String(currentProfile?.role || "").toLowerCase()
  );
}

function isAdmin() {
  return String(currentProfile?.role || "").toLowerCase() === "admin";
}

function isApprovedStudent() {
  return (
    String(currentProfile?.role || "").toLowerCase() === "student" &&
    String(currentProfile?.approval_status || "").toLowerCase() === "approved"
  );
}

function requireTeacher() {
  if (!isTeacher()) {
    throw new Error("Chỉ giáo viên mới được thực hiện thao tác này.");
  }
}

function requireStudent() {
  if (!isApprovedStudent()) {
    throw new Error("Tài khoản học viên chưa được phê duyệt.");
  }
}

function setButtonLoading(button, loading, originalText = "Xác nhận") {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "Đang xử lý..." : originalText;
}

function statusBadge(status) {
  const value = String(status || "pending").toLowerCase();

  const labels = {
    pending: "Chờ duyệt",
    approved: "Đã duyệt",
    rejected: "Từ chối",
    active: "Đang hoạt động",
    inactive: "Ngừng hoạt động",
    published: "Đã đăng",
    draft: "Bản nháp",
    submitted: "Đã nộp",
    graded: "Đã chấm",
    late: "Nộp muộn"
  };

  return `
    <span class="app-badge ${escapeHTML(value)}">
      ${escapeHTML(labels[value] || value)}
    </span>
  `;
}

function parseJson(value, fallback = {}) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  if (typeof value === "object") return value;

  try {
    return JSON.parse(value);
  } catch (_) {
    return fallback;
  }
}

function fileNameSafe(name) {
  return String(name || "file")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
}

function fileSizeText(bytes) {
  if (!bytes) return "0 KB";

  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1) + " KB";
  }

  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}


/* =========================================================
   4. AUTHENTICATION MODAL
========================================================= */

function openAuthModal(mode = "login") {
  currentAuthMode = mode;

  const modal = $("loginModal");

  if (!modal) return;

  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");

  renderAuthPanel(mode);

  document.body.style.overflow = "hidden";
}

function closeAuthModal() {
  const modal = $("loginModal");

  if (!modal) return;

  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";
  clearMessage();
}

function renderAuthPanel(mode = "login") {
  const panel = $("authPanel");

  if (!panel) return;

  currentAuthMode = mode;
  clearMessage();

  panel.innerHTML = `
    <div class="auth-tabs">

      <button
        type="button"
        class="auth-tab ${mode === "login" ? "active" : ""}"
        onclick="renderAuthPanel('login')"
      >
        Học viên
      </button>

      <button
        type="button"
        class="auth-tab ${mode === "register" ? "active" : ""}"
        onclick="renderAuthPanel('register')"
      >
        Đăng ký
      </button>

      <button
        type="button"
        class="auth-tab ${mode === "teacher" ? "active" : ""}"
        onclick="renderAuthPanel('teacher')"
      >
        Giáo viên
      </button>

    </div>

    ${
      mode === "register"
        ? renderRegisterForm()
        : mode === "teacher"
          ? renderTeacherLoginForm()
          : renderStudentLoginForm()
    }
  `;

  bindAuthForms();
}

function renderStudentLoginForm() {
  return `
    <form id="studentLoginForm" class="auth-form">

      <h3>Chào mừng bạn trở lại!</h3>

      <p>Đăng nhập để tiếp tục hành trình học tiếng Trung.</p>

      <div class="auth-field">
        <label>Email</label>
        <input
          id="studentLoginEmail"
          type="email"
          autocomplete="email"
          required
        >
      </div>

      <div class="auth-field">
        <label>Mật khẩu</label>
        <input
          id="studentLoginPassword"
          type="password"
          autocomplete="current-password"
          required
        >
      </div>

      <button class="auth-submit" type="submit">
        Đăng nhập học viên
      </button>

    </form>

    <div class="auth-switch">
      Chưa có tài khoản?
      <button type="button" onclick="renderAuthPanel('register')">
        Đăng ký ngay
      </button>
    </div>
  `;
}

function renderTeacherLoginForm() {
  return `
    <form id="teacherLoginForm" class="auth-form">

      <h3>Khu vực giáo viên</h3>

      <p>Đăng nhập bằng tài khoản giáo viên đã được cấp quyền.</p>

      <div class="auth-field">
        <label>Email giáo viên</label>
        <input
          id="teacherLoginEmail"
          type="email"
          autocomplete="username"
          required
        >
      </div>

      <div class="auth-field">
        <label>Mật khẩu</label>
        <input
          id="teacherLoginPassword"
          type="password"
          autocomplete="current-password"
          required
        >
      </div>

      <button class="auth-submit" type="submit">
        Đăng nhập giáo viên
      </button>

    </form>

    <div class="auth-notice">
      Tài khoản giáo viên không được đăng ký công khai.
    </div>
  `;
}

function renderRegisterForm() {
  return `
    <form id="studentRegisterForm" class="auth-form">

      <h3>Tạo tài khoản học viên</h3>

      <p>Đăng ký để tham gia lớp học tại QUYNH HANZII WORLD.</p>

      <div class="auth-field">
        <label>Họ và tên</label>
        <input id="registerName" type="text" required>
      </div>

      <div class="auth-field">
        <label>Email</label>
        <input id="registerEmail" type="email" required>
      </div>

      <div class="auth-field">
        <label>Mật khẩu</label>
        <input
          id="registerPassword"
          type="password"
          minlength="6"
          required
        >
      </div>

      <div class="auth-field">
        <label>Nhập lại mật khẩu</label>
        <input
          id="registerConfirmPassword"
          type="password"
          minlength="6"
          required
        >
      </div>

      <button class="auth-submit" type="submit">
        Đăng ký tài khoản
      </button>

    </form>

    <div class="auth-switch">
      Đã có tài khoản?
      <button type="button" onclick="renderAuthPanel('login')">
        Đăng nhập
      </button>
    </div>
  `;
}

function bindAuthForms() {
  $("studentLoginForm")?.addEventListener("submit", loginStudent);
  $("teacherLoginForm")?.addEventListener("submit", loginTeacher);
  $("studentRegisterForm")?.addEventListener("submit", registerStudent);
}


/* =========================================================
   5. STUDENT REGISTRATION
========================================================= */

async function registerStudent(event) {
  event.preventDefault();

  clearMessage();

  const name = $("registerName")?.value.trim();
  const email = $("registerEmail")?.value.trim().toLowerCase();
  const password = $("registerPassword")?.value;
  const confirmPassword = $("registerConfirmPassword")?.value;

  const button = event.submitter;

  if (!name || !email || !password) {
    showMessage("Vui lòng điền đầy đủ thông tin.");
    return;
  }

  if (password.length < 6) {
    showMessage("Mật khẩu cần có ít nhất 6 ký tự.");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Hai mật khẩu không trùng khớp.");
    return;
  }

  setButtonLoading(button, true, "Đăng ký tài khoản");

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name
        }
      }
    });

    if (error) throw error;

    if (!data.user) {
      throw new Error("Không thể tạo tài khoản.");
    }

    if (data.session) {
      await supabaseClient.auth.signOut();
    }

    event.target.reset();

    showMessage(
      "Đăng ký thành công! Hãy xác nhận email nếu được yêu cầu và chờ giáo viên phê duyệt tài khoản.",
      "success"
    );

  } catch (error) {
    showMessage(friendlyError(error));
  } finally {
    setButtonLoading(button, false, "Đăng ký tài khoản");
  }
}


/* =========================================================
   6. LOGIN
========================================================= */

async function loginStudent(event) {
  event.preventDefault();

  clearMessage();

  const email = $("studentLoginEmail")?.value.trim().toLowerCase();
  const password = $("studentLoginPassword")?.value;
  const button = event.submitter;

  setButtonLoading(button, true, "Đăng nhập học viên");

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await loadUserProfile(data.user, "student");

  } catch (error) {
    showMessage(friendlyError(error));
    await supabaseClient.auth.signOut();
  } finally {
    setButtonLoading(button, false, "Đăng nhập học viên");
  }
}

async function loginTeacher(event) {
  event.preventDefault();

  clearMessage();

  const email = $("teacherLoginEmail")?.value.trim().toLowerCase();
  const password = $("teacherLoginPassword")?.value;
  const button = event.submitter;

  setButtonLoading(button, true, "Đăng nhập giáo viên");

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await loadUserProfile(data.user, "teacher");

  } catch (error) {
    showMessage(friendlyError(error));
    await supabaseClient.auth.signOut();
  } finally {
    setButtonLoading(button, false, "Đăng nhập giáo viên");
  }
}


/* =========================================================
   7. LOAD USER PROFILE
========================================================= */

async function loadUserProfile(user, expectedRole = null) {
  const { data: profile, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    throw new Error("Không tìm thấy hồ sơ người dùng.");
  }

  const role = String(profile.role || "").toLowerCase();

  if (expectedRole === "teacher" && !["teacher", "admin"].includes(role)) {
    throw new Error("Tài khoản này không có quyền truy cập khu vực giáo viên.");
  }

  if (expectedRole === "student" && role !== "student") {
    throw new Error("Vui lòng sử dụng mục đăng nhập phù hợp với tài khoản.");
  }

  if (role === "student") {
    if (String(profile.approval_status || "").toLowerCase() !== "approved") {
      await supabaseClient.auth.signOut();

      if (profile.approval_status === "rejected") {
        throw new Error("Tài khoản của bạn chưa được chấp thuận.");
      }

      throw new Error("Tài khoản đang chờ giáo viên phê duyệt.");
    }
  } else if (!["teacher", "admin"].includes(role)) {
    throw new Error("Tài khoản chưa được cấp quyền truy cập.");
  }

  currentUser = user;
  currentProfile = profile;

  closeAuthModal();

  if (isTeacher()) {
    await openTeacherDashboard();
  } else {
    await openStudentDashboard();
  }
}


/* =========================================================
   8. SESSION RESTORE
========================================================= */

async function checkExistingSession() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    if (!data.session?.user) return;

    await loadUserProfile(data.session.user);

  } catch (error) {
    console.error("Session error:", error);

    await supabaseClient.auth.signOut();

    currentUser = null;
    currentProfile = null;
  }
}


/* =========================================================
   9. DASHBOARD BASE
========================================================= */

function hidePublicPage() {
  document.body.classList.add("dashboard-mode");
}

function restorePublicPage() {
  document.body.classList.remove("dashboard-mode");

  $("appDashboard")?.remove();

  document.body.style.overflow = "";
}

function createDashboard(role) {
  hidePublicPage();

  $("appDashboard")?.remove();

  const normalizedRole = String(role || "").toLowerCase();
  const teacher = ["teacher", "admin"].includes(normalizedRole);
  const admin = normalizedRole === "admin";

  const menuItems = teacher
    ? [
        ["overview", "⌂", "Tổng quan"],
        ["students", "♙", "Quản lý học viên"],
        ["courses", "▤", "Khóa học"],
        ["classes", "▣", "Lớp học"],
        ["schedules", "◷", "Lịch học"],
        ["assignments", "✎", "Bài tập"],
        ["materials", "▧", "Tài liệu"],
        ["submissions", "✓", "Bài nộp"],
        ...(admin ? [["website", "✧", "Quản lý giao diện website"]] : []),
        ["settings", "⚙", "Tài khoản"]
      ]
    : [
        ["overview", "⌂", "Tổng quan"],
        ["mycourses", "▤", "Khóa học của tôi"],
        ["myschedules", "◷", "Lịch học"],
        ["assignments", "✎", "Bài tập"],
        ["materials", "▧", "Tài liệu"],
        ["submissions", "✓", "Bài làm của tôi"],
        ["settings", "⚙", "Tài khoản"]
      ];

  const dashboard = document.createElement("div");

  dashboard.id = "appDashboard";
  dashboard.className = "app-dashboard";

  dashboard.innerHTML = `
    <aside class="app-sidebar">

      <a href="#" class="brand">
        <div class="brand-symbol">琼</div>

        <div class="brand-text">
          <strong>QUYNH HANZII WORLD</strong>
          <small>LEARNING MANAGEMENT</small>
        </div>
      </a>

      <nav class="app-sidebar-menu">
        ${menuItems.map(item => `
          <button
            type="button"
            data-page="${item[0]}"
            onclick="navigateDashboard('${item[0]}')"
            class="${item[0] === "overview" ? "active" : ""}"
          >
            <span>${item[1]}</span>
            ${item[2]}
          </button>
        `).join("")}
      </nav>

      <div class="app-sidebar-bottom">
        <button
          type="button"
          class="app-btn danger"
          onclick="logout()"
          style="width:100%"
        >
          ↪ Đăng xuất
        </button>
      </div>

    </aside>

    <main class="app-main">

      <header class="app-topbar">

        <div>
          <h1 id="dashboardTitle">Tổng quan</h1>
          <p id="dashboardSubtitle">Chào mừng đến với không gian học tập.</p>
        </div>

        <div class="app-user-info">

          <div>
            <strong>${escapeHTML(currentProfile?.full_name || "Người dùng")}</strong>
            <p style="font-size:10px;color:#b6accd">
              ${admin ? "Quản trị viên" : teacher ? "Giáo viên" : "Học viên"}
            </p>
          </div>

          <div class="app-avatar">
            ${escapeHTML((currentProfile?.full_name || "Q").charAt(0).toUpperCase())}
          </div>

        </div>

      </header>

      <section id="dashboardContent"></section>

    </main>
  `;

  document.body.appendChild(dashboard);

  currentDashboardPage = "overview";
}


/* =========================================================
   10. LOAD DATA
========================================================= */

async function loadStudents() {
  requireTeacher();

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("role", "student")
    .order("created_at", { ascending: false });

  if (error) throw error;

  allStudents = data || [];
}

async function loadCourses() {
  const { data, error } = await supabaseClient
    .from("courses")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;

  allCourses = data || [];
}

async function loadClasses() {
  const query = supabaseClient
    .from("classes")
    .select("*")
    .order("created_at", { ascending: false });

  const { data, error } = await query;

  if (error) throw error;

  allClasses = data || [];
}

async function loadSchedules() {
  const { data, error } = await supabaseClient
    .from("class_schedules")
    .select("*")
    .order("study_date", { ascending: true });

  if (error) throw error;

  allSchedules = data || [];
}

async function loadStudentData() {
  requireStudent();

  const { data: memberships, error } = await supabaseClient
    .from("class_students")
    .select("class_id")
    .eq("student_id", currentUser.id);

  if (error) throw error;

  studentClassIds = [...new Set(
    (memberships || []).map(item => item.class_id)
  )];

  if (!studentClassIds.length) {
    allClasses = [];
    allCourses = [];
    allSchedules = [];
    return;
  }

  const { data: classes, error: classError } = await supabaseClient
    .from("classes")
    .select("*")
    .in("id", studentClassIds);

  if (classError) throw classError;

  allClasses = classes || [];

  const courseIds = [...new Set(
    allClasses.map(item => item.course_id).filter(Boolean)
  )];

  if (courseIds.length) {
    const { data: courses, error: courseError } = await supabaseClient
      .from("courses")
      .select("*")
      .in("id", courseIds);

    if (courseError) throw courseError;

    allCourses = courses || [];
  } else {
    allCourses = [];
  }

  const { data: schedules, error: scheduleError } = await supabaseClient
    .from("class_schedules")
    .select("*")
    .in("class_id", studentClassIds)
    .order("study_date", { ascending: true });

  if (scheduleError) throw scheduleError;

  allSchedules = schedules || [];
}

async function loadAssignments() {
  let query = supabaseClient
    .from("assignments")
    .select("*")
    .order("created_at", { ascending: false });

  if (!isTeacher()) {
    if (!studentClassIds.length) {
      allAssignments = [];
      return;
    }

    query = query.in("class_id", studentClassIds);
  }

  const { data, error } = await query;

  if (error) throw error;

  allAssignments = data || [];
}

async function loadMaterials() {
  let query = supabaseClient
    .from("materials")
    .select("*")
    .order("created_at", { ascending: false });

  if (!isTeacher()) {
    if (!studentClassIds.length) {
      allMaterials = [];
      return;
    }

    query = query.in("class_id", studentClassIds);
  }

  const { data, error } = await query;

  if (error) throw error;

  allMaterials = data || [];
}

async function loadSubmissions() {
  let query = supabaseClient
    .from("submissions")
    .select("*")
    .order("submitted_at", { ascending: false });

  if (!isTeacher()) {
    query = query.eq("student_id", currentUser.id);
  }

  const { data, error } = await query;

  if (error) throw error;

  allSubmissions = data || [];
}

async function loadWebsiteContent() {
  if (!isAdmin()) {
    throw new Error("Chỉ Admin mới được quản lý nội dung website.");
  }

  const { data, error } = await supabaseClient
    .from("website_content")
    .select("*")
    .order("section_key", { ascending: true });

  if (error) throw error;

  allWebsiteContent = data || [];
}


/* =========================================================
   11. OPEN DASHBOARDS
========================================================= */

async function openTeacherDashboard() {
  createDashboard(currentProfile.role);

  await Promise.all([
    loadStudents(),
    loadCourses(),
    loadClasses(),
    loadSchedules(),
    loadAssignments(),
    loadMaterials(),
    loadSubmissions()
  ]);

  await renderDashboardPage("overview");
}

async function openStudentDashboard() {
  createDashboard("student");

  await loadStudentData();

  await Promise.all([
    loadAssignments(),
    loadMaterials(),
    loadSubmissions()
  ]);

  await renderDashboardPage("overview");
}


/* =========================================================
   12. NAVIGATION
========================================================= */

async function navigateDashboard(page) {
  if (page === "website" && !isAdmin()) {
    alert("Bạn không có quyền truy cập khu vực này.");
    return;
  }

  currentDashboardPage = page;

  document.querySelectorAll(".app-sidebar-menu button").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  await renderDashboardPage(page);
}

async function renderDashboardPage(page) {
  const titles = {
    overview: ["Tổng quan", "Chào mừng đến với QUYNH HANZII WORLD."],
    students: ["Quản lý học viên", "Theo dõi và phê duyệt tài khoản học viên."],
    courses: ["Quản lý khóa học", "Tạo và quản lý các khóa học tiếng Trung."],
    classes: ["Quản lý lớp học", "Tổ chức lớp và danh sách thành viên."],
    schedules: ["Lịch học", "Quản lý lịch học của các lớp."],
    mycourses: ["Khóa học của tôi", "Các khóa học bạn đang tham gia."],
    myschedules: ["Lịch học của tôi", "Theo dõi thời gian học tập."],
    assignments: ["Bài tập", "Giao bài, làm bài và theo dõi tiến độ."],
    materials: ["Tài liệu", "Tài liệu học tập dành cho các lớp."],
    submissions: ["Bài nộp", "Theo dõi và chấm bài làm của học viên."],
    website: ["Quản lý giao diện website", "Chỉnh sửa nội dung website."],
    settings: ["Tài khoản", "Thông tin cá nhân và bảo mật."]
  };

  const title = titles[page] || titles.overview;

  setText("dashboardTitle", title[0]);
  setText("dashboardSubtitle", title[1]);

  const content = $("dashboardContent");

  if (!content) return;

  content.innerHTML = `<div class="app-empty">Đang tải dữ liệu...</div>`;

  try {
    switch (page) {
      case "overview":
        content.innerHTML = isTeacher()
          ? renderTeacherOverview()
          : renderStudentOverview();
        break;

      case "students":
        requireTeacher();
        await loadStudents();
        content.innerHTML = renderStudentsPage();
        break;

      case "courses":
        requireTeacher();
        await loadCourses();
        content.innerHTML = renderCoursesPage();
        break;

      case "classes":
        requireTeacher();
        await loadClasses();
        content.innerHTML = renderClassesPage();
        break;

      case "schedules":
        requireTeacher();
        await Promise.all([loadSchedules(), loadClasses()]);
        content.innerHTML = renderSchedulesPage();
        break;

      case "mycourses":
        requireStudent();
        content.innerHTML = renderStudentCoursesPage();
        break;

      case "myschedules":
        requireStudent();
        content.innerHTML = renderStudentSchedulesPage();
        break;

      case "assignments":
        await loadAssignments();
        await loadSubmissions();
        content.innerHTML = renderAssignmentsPage();
        break;

      case "materials":
        await loadMaterials();
        content.innerHTML = renderMaterialsPage();
        break;

      case "submissions":
        await loadSubmissions();
        content.innerHTML = renderSubmissionsPage();
        break;

      case "website":
        if (!isAdmin()) {
          throw new Error("Bạn không có quyền quản lý nội dung website.");
        }
        await loadWebsiteContent();
        content.innerHTML = renderWebsiteManagementPage();
        break;

      case "settings":
        content.innerHTML = renderSettingsPage();
        break;

      default:
        content.innerHTML = `<div class="app-empty">Không tìm thấy nội dung.</div>`;
    }
  } catch (error) {
    content.innerHTML = `
      <div class="app-notice">
        ${escapeHTML(friendlyError(error))}
      </div>
    `;
  }
}


/* =========================================================
   13. DASHBOARD OVERVIEW
========================================================= */

function renderTeacherOverview() {
  const pending = allStudents.filter(
    item => item.approval_status === "pending"
  ).length;

  const approved = allStudents.filter(
    item => item.approval_status === "approved"
  ).length;

  return `
    <div class="app-grid">

      <div class="app-stat">
        <span>Tổng học viên</span>
        <strong>${allStudents.length}</strong>
        <small>Học viên đã đăng ký</small>
      </div>

      <div class="app-stat">
        <span>Chờ phê duyệt</span>
        <strong>${pending}</strong>
        <small>Tài khoản đang chờ</small>
      </div>

      <div class="app-stat">
        <span>Khóa học</span>
        <strong>${allCourses.length}</strong>
        <small>Khóa học hiện có</small>
      </div>

      <div class="app-stat">
        <span>Lớp học</span>
        <strong>${allClasses.length}</strong>
        <small>Lớp đang quản lý</small>
      </div>

      <div class="app-stat">
        <span>Bài tập</span>
        <strong>${allAssignments.length}</strong>
        <small>Bài tập đã tạo</small>
      </div>

      <div class="app-stat">
        <span>Bài nộp</span>
        <strong>${allSubmissions.length}</strong>
        <small>Bài làm của học viên</small>
      </div>

    </div>

    <div class="app-panel" style="margin-top:20px">
      <h2>✦ Quản lý nhanh</h2>

      <div class="app-actions">
        <button class="app-btn" onclick="navigateDashboard('students')">
          Duyệt học viên
        </button>

        <button class="app-btn" onclick="navigateDashboard('courses')">
          Thêm khóa học
        </button>

        <button class="app-btn" onclick="navigateDashboard('classes')">
          Tạo lớp học
        </button>

        <button class="app-btn" onclick="navigateDashboard('assignments')">
          Tạo bài tập
        </button>

        <button class="app-btn" onclick="navigateDashboard('materials')">
          Đăng tài liệu
        </button>

        <button class="app-btn" onclick="navigateDashboard('submissions')">
          Xem bài nộp
        </button>

        ${
          isAdmin()
            ? `<button class="app-btn" onclick="navigateDashboard('website')">Quản lý website</button>`
            : ""
        }
      </div>
    </div>

    <div class="app-panel" style="margin-top:20px">
      <h2>Học viên đăng ký gần đây</h2>
      ${renderRecentStudents()}
    </div>
  `;
}

function renderRecentStudents() {
  const students = allStudents.slice(0, 5);

  if (!students.length) {
    return `<div class="app-empty">Chưa có học viên đăng ký.</div>`;
  }

  return `
    <div class="app-table-wrap">
      <table class="app-table">
        <thead>
          <tr>
            <th>Họ tên</th>
            <th>Email</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          ${students.map(student => `
            <tr>
              <td>${escapeHTML(student.full_name)}</td>
              <td>${escapeHTML(student.email)}</td>
              <td>${statusBadge(student.approval_status)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderStudentOverview() {
  const nextSchedule = allSchedules.find(schedule => {
    return !schedule.study_date ||
      new Date(schedule.study_date) >= new Date(new Date().toDateString());
  });

  const pendingAssignments = allAssignments.filter(assignment =>
    !allSubmissions.some(submission =>
      submission.assignment_id === assignment.id
    )
  );

  return `
    <div class="app-grid">

      <div class="app-stat">
        <span>Lớp học</span>
        <strong>${allClasses.length}</strong>
        <small>Lớp đang tham gia</small>
      </div>

      <div class="app-stat">
        <span>Khóa học</span>
        <strong>${allCourses.length}</strong>
        <small>Khóa học của bạn</small>
      </div>

      <div class="app-stat">
        <span>Bài tập</span>
        <strong>${allAssignments.length}</strong>
        <small>Bài tập được giao</small>
      </div>

      <div class="app-stat">
        <span>Chưa nộp</span>
        <strong>${pendingAssignments.length}</strong>
        <small>Bài tập cần hoàn thành</small>
      </div>

    </div>

    <div class="app-content-grid" style="margin-top:20px">

      <div class="app-panel">
        <h2>Chào mừng bạn!</h2>

        <p style="color:#b6accd;font-size:13px;line-height:2">
          Chúc bạn có những giờ học thật hiệu quả
          tại QUYNH HANZII WORLD.
        </p>

        <div class="app-actions" style="margin-top:18px">
          <button class="app-btn primary" onclick="navigateDashboard('assignments')">
            Xem bài tập
          </button>

          <button class="app-btn" onclick="navigateDashboard('materials')">
            Tài liệu học tập
          </button>
        </div>
      </div>

      <div class="app-panel">
        <h2>Lịch học tiếp theo</h2>

        ${
          nextSchedule
            ? `
              <p style="color:#b6accd;font-size:13px;line-height:2">
                ${escapeHTML(nextSchedule.title || "Buổi học")}<br>
                Ngày: ${formatDate(nextSchedule.study_date)}<br>
                Giờ: ${formatTime(nextSchedule.start_time)}
              </p>
            `
            : `<div class="app-empty">Chưa có lịch học sắp tới.</div>`
        }
      </div>

    </div>
  `;
}


/* =========================================================
   14. STUDENT MANAGEMENT
========================================================= */

function renderStudentsPage() {
  return `
    <div class="app-panel">

      <div style="display:flex;align-items:center;justify-content:space-between;gap:15px;flex-wrap:wrap">
        <h2>Danh sách học viên</h2>

        <button class="app-btn" onclick="refreshStudents()">
          ↻ Làm mới
        </button>
      </div>

      <div class="app-actions">
        <input
          id="studentSearch"
          class="app-input"
          placeholder="Tìm theo tên hoặc email..."
          oninput="filterStudents()"
          style="max-width:320px"
        >

        <select
          id="studentStatusFilter"
          class="app-select"
          onchange="filterStudents()"
          style="max-width:190px"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Đã từ chối</option>
        </select>
      </div>

      <div id="studentsTable">
        ${renderStudentsTable(allStudents)}
      </div>

    </div>
  `;
}

function renderStudentsTable(students) {
  if (!students.length) {
    return `<div class="app-empty">Không tìm thấy học viên.</div>`;
  }

  return `
    <div class="app-table-wrap">
      <table class="app-table">
        <thead>
          <tr>
            <th>Họ và tên</th>
            <th>Email</th>
            <th>Ngày đăng ký</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          ${students.map(student => `
            <tr>
              <td>${escapeHTML(student.full_name)}</td>
              <td>${escapeHTML(student.email)}</td>
              <td>${formatDate(student.created_at)}</td>
              <td>${statusBadge(student.approval_status)}</td>
              <td>
                ${
                  student.approval_status !== "approved"
                    ? `<button class="app-btn success" onclick="updateStudentStatus('${student.id}','approved')">Duyệt</button>`
                    : ""
                }

                ${
                  student.approval_status !== "rejected"
                    ? `<button class="app-btn danger" onclick="updateStudentStatus('${student.id}','rejected')">Từ chối</button>`
                    : ""
                }
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function filterStudents() {
  const keyword = $("studentSearch")?.value.toLowerCase() || "";
  const status = $("studentStatusFilter")?.value || "all";

  const filtered = allStudents.filter(student => {
    const matchesKeyword =
      String(student.full_name || "").toLowerCase().includes(keyword) ||
      String(student.email || "").toLowerCase().includes(keyword);

    const matchesStatus =
      status === "all" || student.approval_status === status;

    return matchesKeyword && matchesStatus;
  });

  if ($("studentsTable")) {
    $("studentsTable").innerHTML = renderStudentsTable(filtered);
  }
}

async function refreshStudents() {
  try {
    await loadStudents();
    await renderDashboardPage("students");
  } catch (error) {
    alert(friendlyError(error));
  }
}

async function updateStudentStatus(studentId, status) {
  try {
    requireTeacher();

    if (!confirm(
      status === "approved"
        ? "Bạn có chắc chắn muốn phê duyệt học viên này?"
        : "Bạn có chắc chắn muốn từ chối học viên này?"
    )) return;

    const { error } = await supabaseClient
      .from("profiles")
      .update({
        approval_status: status,
        updated_at: new Date().toISOString()
      })
      .eq("id", studentId)
      .eq("role", "student");

    if (error) throw error;

    await loadStudents();
    await renderDashboardPage("students");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   15. COURSE MANAGEMENT
========================================================= */

function renderCoursesPage() {
  return `
    <div class="app-panel">

      <div style="display:flex;justify-content:space-between;align-items:center;gap:15px;flex-wrap:wrap">
        <h2>Danh sách khóa học</h2>

        <button class="app-btn primary" onclick="showCourseForm()">
          + Thêm khóa học
        </button>
      </div>

      ${renderCoursesTable(allCourses)}

    </div>
  `;
}

function renderCoursesTable(courses) {
  if (!courses.length) {
    return `<div class="app-empty">Chưa có khóa học.</div>`;
  }

  return `
    <div class="app-table-wrap">
      <table class="app-table">
        <thead>
          <tr>
            <th>Tên khóa học</th>
            <th>Trình độ</th>
            <th>Mô tả</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          ${courses.map(course => `
            <tr>
              <td>${escapeHTML(course.name)}</td>
              <td>${escapeHTML(course.level || "—")}</td>
              <td>${escapeHTML(course.description || "—")}</td>
              <td>${statusBadge(course.status)}</td>
              <td>
                <button class="app-btn" onclick="showCourseForm('${course.id}')">Sửa</button>
                <button class="app-btn danger" onclick="deleteCourse('${course.id}')">Xóa</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function showCourseForm(courseId = null) {
  const course = allCourses.find(item => item.id === courseId);

  showAppModal(
    course ? "Chỉnh sửa khóa học" : "Thêm khóa học",
    `
      <form id="courseForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tên khóa học</label>
          <input
            class="app-input"
            name="name"
            value="${escapeHTML(course?.name || "")}"
            required
          >
        </div>

        <div class="app-form-field">
          <label>Trình độ</label>
          <select class="app-select" name="level">
            ${["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "Khác"]
              .map(level => `
                <option value="${level}" ${course?.level === level ? "selected" : ""}>
                  ${level}
                </option>
              `).join("")}
          </select>
        </div>

        <div class="app-form-field">
          <label>Trạng thái</label>
          <select class="app-select" name="status">
            <option value="active" ${course?.status === "active" ? "selected" : ""}>Đang hoạt động</option>
            <option value="inactive" ${course?.status === "inactive" ? "selected" : ""}>Ngừng hoạt động</option>
          </select>
        </div>

        <div class="app-form-field full">
          <label>Mô tả</label>
          <textarea class="app-textarea" name="description">${escapeHTML(course?.description || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">Lưu khóa học</button>
        </div>

      </form>
    `,
    async () => {
      const form = $("courseForm");

      if (!form.reportValidity()) return;

      const values = Object.fromEntries(new FormData(form).entries());

      const payload = {
        name: values.name.trim(),
        level: values.level,
        description: values.description.trim(),
        status: values.status,
        teacher_id: course?.teacher_id || currentUser.id
      };

      try {
        const result = courseId
          ? await supabaseClient.from("courses").update(payload).eq("id", courseId)
          : await supabaseClient.from("courses").insert(payload);

        if (result.error) throw result.error;

        closeAppModal();
        await loadCourses();
        await renderDashboardPage("courses");

      } catch (error) {
        alert(friendlyError(error));
      }
    }
  );
}

async function deleteCourse(courseId) {
  if (!confirm("Bạn có chắc chắn muốn xóa khóa học này?")) return;

  try {
    const { error } = await supabaseClient
      .from("courses")
      .delete()
      .eq("id", courseId);

    if (error) throw error;

    await loadCourses();
    await renderDashboardPage("courses");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   16. CLASS MANAGEMENT
========================================================= */

function renderClassesPage() {
  return `
    <div class="app-panel">

      <div style="display:flex;justify-content:space-between;align-items:center;gap:15px;flex-wrap:wrap">
        <h2>Danh sách lớp học</h2>

        <button class="app-btn primary" onclick="showClassForm()">
          + Thêm lớp học
        </button>
      </div>

      ${renderClassesTable(allClasses)}

    </div>
  `;
}

function renderClassesTable(classes) {
  if (!classes.length) {
    return `<div class="app-empty">Chưa có lớp học nào.</div>`;
  }

  return `
    <div class="app-table-wrap">
      <table class="app-table">
        <thead>
          <tr>
            <th>Tên lớp</th>
            <th>Khóa học</th>
            <th>Mô tả</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          ${classes.map(item => {
            const course = allCourses.find(c => c.id === item.course_id);

            return `
              <tr>
                <td>${escapeHTML(item.name)}</td>
                <td>${escapeHTML(course?.name || "—")}</td>
                <td>${escapeHTML(item.description || "—")}</td>
                <td>${statusBadge(item.status)}</td>
                <td>
                  <button class="app-btn" onclick="showClassForm('${item.id}')">Sửa</button>
                  <button class="app-btn" onclick="showClassMembers('${item.id}')">Học viên</button>
                  <button class="app-btn danger" onclick="deleteClass('${item.id}')">Xóa</button>
                </td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function showClassForm(classId = null) {
  const item = allClasses.find(c => c.id === classId);

  showAppModal(
    item ? "Chỉnh sửa lớp học" : "Tạo lớp học",
    `
      <form id="classForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tên lớp học</label>
          <input class="app-input" name="name" value="${escapeHTML(item?.name || "")}" required>
        </div>

        <div class="app-form-field full">
          <label>Khóa học</label>
          <select class="app-select" name="course_id">
            <option value="">Chưa chọn khóa học</option>
            ${allCourses.map(course => `
              <option value="${course.id}" ${item?.course_id === course.id ? "selected" : ""}>
                ${escapeHTML(course.name)}
              </option>
            `).join("")}
          </select>
        </div>

        <div class="app-form-field">
          <label>Trạng thái</label>
          <select class="app-select" name="status">
            <option value="active" ${item?.status === "active" ? "selected" : ""}>Đang hoạt động</option>
            <option value="inactive" ${item?.status === "inactive" ? "selected" : ""}>Ngừng hoạt động</option>
          </select>
        </div>

        <div class="app-form-field full">
          <label>Mô tả</label>
          <textarea class="app-textarea" name="description">${escapeHTML(item?.description || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">Lưu lớp học</button>
        </div>

      </form>
    `,
    async () => {
      const form = $("classForm");

      if (!form.reportValidity()) return;

      const values = Object.fromEntries(new FormData(form).entries());

      const payload = {
        name: values.name.trim(),
        description: values.description.trim(),
        course_id: values.course_id || null,
        status: values.status,
        teacher_id: item?.teacher_id || currentUser.id
      };

      try {
        const result = classId
          ? await supabaseClient.from("classes").update(payload).eq("id", classId)
          : await supabaseClient.from("classes").insert(payload);

        if (result.error) throw result.error;

        closeAppModal();
        await loadClasses();
        await renderDashboardPage("classes");

      } catch (error) {
        alert(friendlyError(error));
      }
    }
  );
}

async function deleteClass(classId) {
  if (!confirm("Bạn có chắc chắn muốn xóa lớp học này?")) return;

  try {
    const { error } = await supabaseClient
      .from("classes")
      .delete()
      .eq("id", classId);

    if (error) throw error;

    await loadClasses();
    await renderDashboardPage("classes");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   17. CLASS MEMBERS
========================================================= */

async function showClassMembers(classId) {
  const classItem = allClasses.find(item => item.id === classId);

  if (!classItem) return;

  try {
    const { data: memberships, error } = await supabaseClient
      .from("class_students")
      .select("*")
      .eq("class_id", classId);

    if (error) throw error;

    const memberIds = (memberships || []).map(item => item.student_id);

    const members = allStudents.filter(student =>
      memberIds.includes(student.id)
    );

    const availableStudents = allStudents.filter(student =>
      student.approval_status === "approved" &&
      !memberIds.includes(student.id)
    );

    showAppModal(
      "Học viên lớp " + classItem.name,
      `
        <div class="app-panel" style="margin-bottom:18px">
          <h3>Thêm học viên vào lớp</h3>

          ${
            availableStudents.length
              ? `
                <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
                  <select class="app-select" id="addStudentSelect" style="flex:1;min-width:180px">
                    ${availableStudents.map(student => `
                      <option value="${student.id}">
                        ${escapeHTML(student.full_name)} — ${escapeHTML(student.email)}
                      </option>
                    `).join("")}
                  </select>

                  <button class="app-btn primary" onclick="addStudentToClass('${classId}')">
                    + Thêm
                  </button>
                </div>
              `
              : `<p>Không có học viên mới.</p>`
          }
        </div>

        <div class="app-panel">
          <h3>Danh sách thành viên (${members.length})</h3>

          ${
            members.length
              ? `
                <div class="app-table-wrap">
                  <table class="app-table">
                    <thead>
                      <tr><th>Họ tên</th><th>Email</th><th>Thao tác</th></tr>
                    </thead>
                    <tbody>
                      ${members.map(student => `
                        <tr>
                          <td>${escapeHTML(student.full_name)}</td>
                          <td>${escapeHTML(student.email)}</td>
                          <td>
                            <button class="app-btn danger" onclick="removeStudentFromClass('${classId}','${student.id}')">
                              Xóa khỏi lớp
                            </button>
                          </td>
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>
              `
              : `<div class="app-empty">Lớp học chưa có học viên.</div>`
          }
        </div>
      `
    );

  } catch (error) {
    alert(friendlyError(error));
  }
}

async function addStudentToClass(classId) {
  const studentId = $("addStudentSelect")?.value;

  if (!studentId) {
    alert("Vui lòng chọn học viên.");
    return;
  }

  try {
    const { data: existing, error: checkError } = await supabaseClient
      .from("class_students")
      .select("id")
      .eq("class_id", classId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (checkError) throw checkError;

    if (existing) {
      alert("Học viên đã có trong lớp.");
      return;
    }

    const { error } = await supabaseClient
      .from("class_students")
      .insert({
        class_id: classId,
        student_id: studentId
      });

    if (error) throw error;

    await showClassMembers(classId);

  } catch (error) {
    alert(friendlyError(error));
  }
}

async function removeStudentFromClass(classId, studentId) {
  if (!confirm("Bạn có chắc chắn muốn xóa học viên khỏi lớp?")) return;

  try {
    const { error } = await supabaseClient
      .from("class_students")
      .delete()
      .eq("class_id", classId)
      .eq("student_id", studentId);

    if (error) throw error;

    await showClassMembers(classId);

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   18. SCHEDULE MANAGEMENT
========================================================= */

function renderSchedulesPage() {
  return `
    <div class="app-panel">

      <div style="display:flex;justify-content:space-between;align-items:center;gap:15px;flex-wrap:wrap">
        <h2>Danh sách lịch học</h2>

        <button class="app-btn primary" onclick="showScheduleForm()">
          + Thêm lịch học
        </button>
      </div>

      ${renderSchedulesTable(allSchedules)}
    </div>
  `;
}

function renderSchedulesTable(schedules) {
  if (!schedules.length) {
    return `<div class="app-empty">Chưa có lịch học nào.</div>`;
  }

  return `
    <div class="app-table-wrap">
      <table class="app-table">
        <thead>
          <tr>
            <th>Buổi học</th>
            <th>Lớp</th>
            <th>Ngày</th>
            <th>Thời gian</th>
            <th>Hình thức</th>
            ${isTeacher() ? "<th>Thao tác</th>" : ""}
          </tr>
        </thead>

        <tbody>
          ${schedules.map(schedule => {
            const classItem = allClasses.find(c => c.id === schedule.class_id);

            return `
              <tr>
                <td>${escapeHTML(schedule.title)}</td>
                <td>${escapeHTML(classItem?.name || "—")}</td>
                <td>${formatDate(schedule.study_date)}</td>
                <td>${formatTime(schedule.start_time)} - ${formatTime(schedule.end_time)}</td>
                <td>${escapeHTML(schedule.learning_mode || "—")}</td>

                ${
                  isTeacher()
                    ? `
                      <td>
                        <button class="app-btn" onclick="showScheduleForm('${schedule.id}')">Sửa</button>
                        <button class="app-btn danger" onclick="deleteSchedule('${schedule.id}')">Xóa</button>
                      </td>
                    `
                    : ""
                }
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function showScheduleForm(scheduleId = null) {
  const schedule = allSchedules.find(item => item.id === scheduleId);

  showAppModal(
    schedule ? "Chỉnh sửa lịch học" : "Tạo lịch học",
    `
      <form id="scheduleForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tên buổi học</label>
          <input class="app-input" name="title" value="${escapeHTML(schedule?.title || "")}" required>
        </div>

        <div class="app-form-field full">
          <label>Lớp học</label>
          <select class="app-select" name="class_id" required>
            <option value="">Chọn lớp học</option>
            ${allClasses.map(item => `
              <option value="${item.id}" ${schedule?.class_id === item.id ? "selected" : ""}>
                ${escapeHTML(item.name)}
              </option>
            `).join("")}
          </select>
        </div>

        <div class="app-form-field">
          <label>Ngày học</label>
          <input class="app-input" name="study_date" type="date" value="${escapeHTML(schedule?.study_date || "")}" required>
        </div>

        <div class="app-form-field">
          <label>Hình thức</label>
          <select class="app-select" name="learning_mode">
            <option value="Online" ${schedule?.learning_mode === "Online" ? "selected" : ""}>Online</option>
            <option value="Offline" ${schedule?.learning_mode === "Offline" ? "selected" : ""}>Offline</option>
          </select>
        </div>

        <div class="app-form-field">
          <label>Giờ bắt đầu</label>
          <input class="app-input" name="start_time" type="time" value="${escapeHTML(schedule?.start_time || "")}" required>
        </div>

        <div class="app-form-field">
          <label>Giờ kết thúc</label>
          <input class="app-input" name="end_time" type="time" value="${escapeHTML(schedule?.end_time || "")}" required>
        </div>

        <div class="app-form-field full">
          <label>Link học trực tuyến</label>
          <input class="app-input" name="meeting_url" type="url" value="${escapeHTML(schedule?.meeting_url || "")}">
        </div>

        <div class="app-form-field full">
          <label>Địa điểm</label>
          <input class="app-input" name="location" value="${escapeHTML(schedule?.location || "")}">
        </div>

        <div class="app-form-field full">
          <label>Ghi chú</label>
          <textarea class="app-textarea" name="notes">${escapeHTML(schedule?.notes || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">Lưu lịch học</button>
        </div>

      </form>
    `,
    async () => {
      const form = $("scheduleForm");

      if (!form.reportValidity()) return;

      const values = Object.fromEntries(new FormData(form).entries());

      if (values.end_time <= values.start_time) {
        alert("Giờ kết thúc phải sau giờ bắt đầu.");
        return;
      }

      const meetingUrl = values.meeting_url.trim();

      if (meetingUrl && !safeUrl(meetingUrl)) {
        alert("Link học trực tuyến không hợp lệ.");
        return;
      }

      const payload = {
        title: values.title.trim(),
        class_id: values.class_id,
        teacher_id: schedule?.teacher_id || currentUser.id,
        study_date: values.study_date,
        start_time: values.start_time,
        end_time: values.end_time,
        learning_mode: values.learning_mode,
        meeting_url: meetingUrl || null,
        location: values.location.trim(),
        notes: values.notes.trim()
      };

      try {
        const result = scheduleId
          ? await supabaseClient.from("class_schedules").update(payload).eq("id", scheduleId)
          : await supabaseClient.from("class_schedules").insert(payload);

        if (result.error) throw result.error;

        closeAppModal();
        await loadSchedules();
        await renderDashboardPage("schedules");

      } catch (error) {
        alert(friendlyError(error));
      }
    }
  );
}

async function deleteSchedule(scheduleId) {
  if (!confirm("Bạn có chắc chắn muốn xóa lịch học này?")) return;

  try {
    const { error } = await supabaseClient
      .from("class_schedules")
      .delete()
      .eq("id", scheduleId);

    if (error) throw error;

    await loadSchedules();
    await renderDashboardPage("schedules");

  } catch (error) {
    alert(friendlyError(error));
  }
}

function renderStudentCoursesPage() {
  if (!allClasses.length) {
    return `
      <div class="app-panel">
        <div class="app-empty">
          Bạn chưa được xếp vào lớp học nào.
          Vui lòng liên hệ giáo viên.
        </div>
      </div>
    `;
  }

  return `
    <div class="app-content-grid">
      ${allClasses.map(item => {
        const course = allCourses.find(c => c.id === item.course_id);

        return `
          <div class="app-panel">
            <h2>${escapeHTML(item.name)}</h2>

            <p style="color:#b6accd;font-size:13px;line-height:2">
              Khóa học: ${escapeHTML(course?.name || "Chưa phân loại")}<br>
              Trình độ: ${escapeHTML(course?.level || "—")}<br>
              Mô tả: ${escapeHTML(item.description || "—")}
            </p>

            ${statusBadge("approved")}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderStudentSchedulesPage() {
  return `
    <div class="app-panel">
      <h2>Lịch học của tôi</h2>
      ${renderSchedulesTable(allSchedules)}
    </div>
  `;
}


/* =========================================================
   19. STORAGE HELPERS
========================================================= */

/*
  Bucket đang được thiết lập PRIVATE.
  Vì vậy không sử dụng getPublicUrl().
  Tệp được lưu bằng đường dẫn trong database.
  Khi mở hoặc tải tệp, ứng dụng tạo signed URL tạm thời.
*/

async function uploadPrivateFile(file, folder) {
  if (!file) return null;

  if (!currentUser) {
    throw new Error("Bạn cần đăng nhập trước khi tải tệp lên.");
  }

  const maxSize = 30 * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error("Tệp không được vượt quá 30 MB.");
  }

  const safeName = fileNameSafe(file.name);
  const uniqueName =
    Date.now() + "_" + Math.random().toString(36).slice(2, 9) + "_" + safeName;

  const path = `${folder}/${currentUser.id}/${uniqueName}`;

  const { data, error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "application/octet-stream"
    });

  if (error) throw error;

  return {
    path: data.path,
    name: file.name,
    type: file.type || "application/octet-stream",
    size: file.size
  };
}

async function getPrivateFileUrl(path) {
  if (!path) return "";

  const { data, error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(path, 60 * 30);

  if (error) throw error;

  return data.signedUrl;
}

async function openPrivateFile(path) {
  try {
    const url = await getPrivateFileUrl(path);

    if (!url) throw new Error("Không thể tạo đường dẫn tệp.");

    window.open(url, "_blank", "noopener,noreferrer");

  } catch (error) {
    alert(friendlyError(error));
  }
}

async function downloadPrivateFile(path, fileName = "tai-lieu") {
  try {
    const url = await getPrivateFileUrl(path);

    if (!url) throw new Error("Không thể tạo đường dẫn tải tệp.");

    const link = document.createElement("a");

    link.href = url;
    link.download = fileName;
    link.target = "_blank";
    link.rel = "noopener";

    document.body.appendChild(link);
    link.click();
    link.remove();

  } catch (error) {
    alert(friendlyError(error));
  }
}

function renderFileLink(file, label = "Mở tệp") {
  if (!file) return "";

  const fileData = typeof file === "string"
    ? { path: file, name: file }
    : file;

  if (!fileData.path) return "";

  return `
    <button
      type="button"
      class="app-btn"
      onclick="openPrivateFile('${escapeHTML(fileData.path)}')"
    >
      ${escapeHTML(label)}: ${escapeHTML(fileData.name || "Tệp đính kèm")}
    </button>
  `;
}


/* =========================================================
   20. ASSIGNMENT MANAGEMENT
========================================================= */

function getAssignmentClassName(assignment) {
  return allClasses.find(item => item.id === assignment.class_id)?.name || "Lớp học";
}

function getSubmissionForAssignment(assignmentId) {
  return allSubmissions.find(item =>
    item.assignment_id === assignmentId &&
    item.student_id === currentUser?.id
  );
}

function renderAssignmentsPage() {
  return `
    <div class="app-panel">

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div>
          <h2>${isTeacher() ? "Quản lý bài tập" : "Bài tập được giao"}</h2>
          <p style="color:#b6accd;font-size:12px;margin-top:8px">
            ${isTeacher()
              ? "Tạo bài tập, giao bài theo lớp và theo dõi tiến độ."
              : "Xem yêu cầu, làm bài và gửi bài cho giáo viên."}
          </p>
        </div>

        ${
          isTeacher()
            ? `<button class="app-btn primary" onclick="showAssignmentForm()">+ Tạo bài tập</button>`
            : ""
        }
      </div>

      <div style="margin-top:20px">
        ${renderAssignmentsList()}
      </div>

    </div>
  `;
}

function renderAssignmentsList() {
  if (!allAssignments.length) {
    return `<div class="app-empty">Hiện chưa có bài tập nào.</div>`;
  }

  return `
    <div class="app-content-grid">
      ${allAssignments.map(assignment => {
        const submission = getSubmissionForAssignment(assignment.id);
        const due = assignment.due_at
          ? new Date(assignment.due_at)
          : null;

        const isOverdue = due && due.getTime() < Date.now() && !submission;

        return `
          <div class="app-panel">

            <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
              <div>
                <h3>${escapeHTML(assignment.title)}</h3>
                <p style="font-size:11px;color:#b6accd;margin-top:6px">
                  ${escapeHTML(getAssignmentClassName(assignment))}
                </p>
              </div>

              ${submission ? statusBadge(submission.status || "submitted") : isOverdue ? statusBadge("late") : statusBadge("pending")}
            </div>

            <p style="font-size:13px;line-height:1.8;color:#c9c0dc;margin-top:14px">
              ${escapeHTML(assignment.description || "Không có mô tả.")}
            </p>

            <div style="font-size:12px;color:#b6accd;line-height:2;margin-top:12px">
              Loại bài: ${escapeHTML(assignment.assignment_type || "Bài tập")}<br>
              Hạn nộp: ${formatDateTime(assignment.due_at)}<br>
              Điểm tối đa: ${escapeHTML(assignment.max_score ?? "—")}
            </div>

            <div class="app-actions" style="margin-top:16px">
              ${
                isTeacher()
                  ? `
                    <button class="app-btn" onclick="showAssignmentForm('${assignment.id}')">Chỉnh sửa</button>
                    <button class="app-btn" onclick="viewAssignmentSubmissions('${assignment.id}')">Xem bài nộp</button>
                    <button class="app-btn danger" onclick="deleteAssignment('${assignment.id}')">Xóa</button>
                  `
                  : `
                    <button class="app-btn primary" onclick="openAssignment('${assignment.id}')">
                      ${submission ? "Xem bài đã nộp" : "Mở bài tập"}
                    </button>
                  `
              }
            </div>

          </div>
        `;
      }).join("")}
    </div>
  `;
}

function showAssignmentForm(assignmentId = null) {
  try {
    requireTeacher();
  } catch (error) {
    alert(error.message);
    return;
  }

  const assignment = allAssignments.find(item => item.id === assignmentId);
  const content = parseJson(assignment?.content, {});

  showAppModal(
    assignment ? "Chỉnh sửa bài tập" : "Tạo bài tập mới",
    `
      <form id="assignmentForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tên bài tập</label>
          <input class="app-input" name="title" value="${escapeHTML(assignment?.title || "")}" required>
        </div>

        <div class="app-form-field full">
          <label>Lớp được giao</label>
          <select class="app-select" name="class_id" required>
            <option value="">Chọn lớp học</option>
            ${allClasses.map(item => `
              <option value="${item.id}" ${assignment?.class_id === item.id ? "selected" : ""}>
                ${escapeHTML(item.name)}
              </option>
            `).join("")}
          </select>
        </div>

        <div class="app-form-field">
          <label>Loại bài tập</label>
          <select class="app-select" name="assignment_type">
            ${["Bài tập tự luận", "Trắc nghiệm", "Bài nghe", "Bài đọc", "Bài viết", "Bài tập tổng hợp", "Khác"]
              .map(type => `
                <option value="${type}" ${assignment?.assignment_type === type ? "selected" : ""}>
                  ${type}
                </option>
              `).join("")}
          </select>
        </div>

        <div class="app-form-field">
          <label>Điểm tối đa</label>
          <input class="app-input" type="number" name="max_score" min="0" step="0.5" value="${escapeHTML(assignment?.max_score ?? 10)}">
        </div>

        <div class="app-form-field full">
          <label>Mô tả / Yêu cầu bài tập</label>
          <textarea class="app-textarea" name="description" rows="4">${escapeHTML(assignment?.description || "")}</textarea>
        </div>

        <div class="app-form-field">
          <label>Thời gian bắt đầu</label>
          <input class="app-input" type="datetime-local" name="start_at" value="${escapeHTML(toDateTimeLocal(assignment?.start_at))}">
        </div>

        <div class="app-form-field">
          <label>Hạn nộp</label>
          <input class="app-input" type="datetime-local" name="due_at" value="${escapeHTML(toDateTimeLocal(assignment?.due_at))}">
        </div>

        <div class="app-form-field">
          <label>Thời lượng (phút, nếu có)</label>
          <input class="app-input" type="number" min="0" name="duration" value="${escapeHTML(assignment?.duration || "")}">
        </div>

        <div class="app-form-field full">
          <label>Nội dung câu hỏi (JSON)</label>
          <textarea
            class="app-textarea"
            name="content"
            rows="8"
            spellcheck="false"
            placeholder='{"questions":[{"question":"...","type":"text","points":1}]}'
          >${escapeHTML(JSON.stringify(content, null, 2))}</textarea>
          <small style="color:#b6accd">
            Có thể để trống nếu chỉ giao bài bằng phần mô tả và tệp đính kèm.
            Nếu nhập JSON, hãy đảm bảo cú pháp hợp lệ.
          </small>
        </div>

        <div class="app-form-field">
          <label>Tệp âm thanh</label>
          <input class="app-input" type="file" name="audio_file" accept="audio/*">
          ${assignment?.audio_url ? `<small>Đã có tệp âm thanh: ${escapeHTML(assignment.audio_url)}</small>` : ""}
        </div>

        <div class="app-form-field">
          <label>Hình ảnh đề bài</label>
          <input class="app-input" type="file" name="image_file" accept="image/*">
          ${assignment?.image_url ? `<small>Đã có hình ảnh đề bài.</small>` : ""}
        </div>

        <div class="app-form-field full">
          <label>Liên kết bên ngoài (nếu có)</label>
          <input class="app-input" type="url" name="external_url" value="${escapeHTML(assignment?.external_url || "")}" placeholder="https://...">
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">
            ${assignment ? "Lưu thay đổi" : "Tạo bài tập"}
          </button>
        </div>

      </form>
    `,
    async () => {
      const form = $("assignmentForm");

      if (!form.reportValidity()) return;

      const values = Object.fromEntries(new FormData(form).entries());

      let parsedContent = {};

      try {
        parsedContent = values.content.trim()
          ? JSON.parse(values.content)
          : {};
      } catch (_) {
        alert("Nội dung câu hỏi không phải JSON hợp lệ.");
        return;
      }

      const externalUrl = values.external_url.trim();

      if (externalUrl && !safeUrl(externalUrl)) {
        alert("Liên kết bên ngoài không hợp lệ.");
        return;
      }

      try {
        let audioPath = assignment?.audio_url || null;
        let imagePath = assignment?.image_url || null;

        const audioFile = form.elements.audio_file.files[0];
        const imageFile = form.elements.image_file.files[0];

        if (audioFile) {
          const uploaded = await uploadPrivateFile(audioFile, "assignments");
          audioPath = uploaded.path;
        }

        if (imageFile) {
          const uploaded = await uploadPrivateFile(imageFile, "assignments");
          imagePath = uploaded.path;
        }

        const payload = {
          teacher_id: currentUser.id,
          class_id: values.class_id,
          title: values.title.trim(),
          description: values.description.trim(),
          assignment_type: values.assignment_type,
          content: parsedContent,
          audio_url: audioPath,
          image_url: imagePath,
          start_at: values.start_at
            ? new Date(values.start_at).toISOString()
            : null,
          due_at: values.due_at
            ? new Date(values.due_at).toISOString()
            : null,
          duration: values.duration ? Number(values.duration) : null,
          max_score: values.max_score ? Number(values.max_score) : 10,
          status: "published",
          external_url: externalUrl || null
        };

        const result = assignmentId
          ? await supabaseClient.from("assignments").update(payload).eq("id", assignmentId)
          : await supabaseClient.from("assignments").insert(payload);

        if (result.error) throw result.error;

        closeAppModal();

        await loadAssignments();
        await renderDashboardPage("assignments");

        alert(assignmentId ? "Đã cập nhật bài tập." : "Đã tạo bài tập thành công.");

      } catch (error) {
        alert(friendlyError(error));
      }
    }
  );
}

function toDateTimeLocal(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

  return local.toISOString().slice(0, 16);
}

async function deleteAssignment(assignmentId) {
  try {
    requireTeacher();

    if (!confirm("Bạn có chắc chắn muốn xóa bài tập này?")) return;

    const { error } = await supabaseClient
      .from("assignments")
      .delete()
      .eq("id", assignmentId);

    if (error) throw error;

    await loadAssignments();
    await renderDashboardPage("assignments");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   21. STUDENT ASSIGNMENT VIEW AND SUBMISSION
========================================================= */

async function openAssignment(assignmentId) {
  try {
    requireStudent();

    const assignment = allAssignments.find(item => item.id === assignmentId);

    if (!assignment) {
      throw new Error("Không tìm thấy bài tập.");
    }

    const existingSubmission = getSubmissionForAssignment(assignmentId);
    const content = parseJson(assignment.content, {});

    const questions = Array.isArray(content.questions)
      ? content.questions
      : [];

    const audioButton = assignment.audio_url
      ? `<button type="button" class="app-btn" onclick="openPrivateFile('${escapeHTML(assignment.audio_url)}')">▶ Nghe âm thanh</button>`
      : "";

    const imageButton = assignment.image_url
      ? `<button type="button" class="app-btn" onclick="openPrivateFile('${escapeHTML(assignment.image_url)}')">Xem hình ảnh đề bài</button>`
      : "";

    const externalButton = assignment.external_url && safeUrl(assignment.external_url)
      ? `<a class="app-btn" href="${escapeHTML(safeUrl(assignment.external_url))}" target="_blank" rel="noopener">Mở liên kết bài tập</a>`
      : "";

    showAppModal(
      assignment.title,
      `
        <div class="app-panel" style="margin-bottom:16px">
          <p style="line-height:1.9">${escapeHTML(assignment.description || "Không có mô tả.")}</p>

          <p style="font-size:12px;color:#b6accd;margin-top:10px">
            Hạn nộp: ${formatDateTime(assignment.due_at)}<br>
            Điểm tối đa: ${escapeHTML(assignment.max_score ?? 10)}
          </p>

          <div class="app-actions" style="margin-top:12px">
            ${audioButton}
            ${imageButton}
            ${externalButton}
          </div>
        </div>

        <form id="studentSubmissionForm" class="app-form-grid">

          ${
            questions.length
              ? questions.map((question, index) => `
                  <div class="app-form-field full app-panel">
                    <label>
                      Câu ${index + 1}.
                      ${escapeHTML(question.question || question.title || "")}
                    </label>

                    ${
                      Array.isArray(question.options)
                        ? `
                          <select class="app-select" name="answer_${index}" ${existingSubmission ? "disabled" : ""}>
                            <option value="">Chọn câu trả lời</option>
                            ${question.options.map(option => `
                              <option value="${escapeHTML(option)}">
                                ${escapeHTML(option)}
                              </option>
                            `).join("")}
                          </select>
                        `
                        : `
                          <textarea
                            class="app-textarea"
                            name="answer_${index}"
                            rows="3"
                            ${existingSubmission ? "disabled" : ""}
                            placeholder="Nhập câu trả lời..."
                          >${escapeHTML(existingSubmission?.answers?.[`answer_${index}`] || "")}</textarea>
                        `
                    }
                  </div>
                `).join("")
              : `
                <div class="app-form-field full">
                  <label>Nội dung bài làm</label>
                  <textarea
                    class="app-textarea"
                    name="answer_text"
                    rows="8"
                    ${existingSubmission ? "disabled" : ""}
                    placeholder="Nhập câu trả lời hoặc nội dung bài làm..."
                  >${escapeHTML(existingSubmission?.answers?.answer_text || "")}</textarea>
                </div>
              `
          }

          ${
            existingSubmission
              ? `
                <div class="app-notice">
                  Bạn đã nộp bài này vào ${formatDateTime(existingSubmission.submitted_at)}.
                  ${existingSubmission.score !== null ? `<br>Điểm: ${escapeHTML(existingSubmission.score)}` : ""}
                  ${existingSubmission.feedback ? `<br>Nhận xét: ${escapeHTML(existingSubmission.feedback)}` : ""}
                </div>
              `
              : `
                <div class="app-form-field full">
                  <label>Đính kèm tệp bài làm (nếu có)</label>
                  <input class="app-input" type="file" name="submission_files" multiple>
                  <small style="color:#b6accd">Có thể tải lên ảnh, PDF, Word, Excel hoặc tệp âm thanh. Tối đa 30 MB mỗi tệp.</small>
                </div>

                <div class="app-form-field full">
                  <button class="app-btn primary" type="submit">
                    Gửi bài làm
                  </button>
                </div>
              `
          }

        </form>
      `,
      existingSubmission
        ? null
        : async () => {
            await submitAssignment(assignment);
          }
    );

  } catch (error) {
    alert(friendlyError(error));
  }
}

async function submitAssignment(assignment) {
  try {
    requireStudent();

    const form = $("studentSubmissionForm");

    if (!form) return;

    const formData = new FormData(form);
    const answers = {};

    for (const [key, value] of formData.entries()) {
      if (key !== "submission_files" && typeof value === "string") {
        answers[key] = value;
      }
    }

    const files = Array.from(form.elements.submission_files?.files || []);
    const uploadedFiles = [];

    for (const file of files) {
      const uploaded = await uploadPrivateFile(file, "submissions");
      uploadedFiles.push(uploaded);
    }

    const existing = getSubmissionForAssignment(assignment.id);

    if (existing) {
      throw new Error("Bạn đã nộp bài tập này rồi.");
    }

    const due = assignment.due_at
      ? new Date(assignment.due_at).getTime()
      : null;

    const status = due && Date.now() > due ? "late" : "submitted";

    const payload = {
      assignment_id: assignment.id,
      student_id: currentUser.id,
      answers,
      file_urls: uploadedFiles,
      score: null,
      feedback: null,
      status,
      submitted_at: new Date().toISOString()
    };

    const { error } = await supabaseClient
      .from("submissions")
      .insert(payload);

    if (error) throw error;

    closeAppModal();

    await loadSubmissions();
    await renderDashboardPage("assignments");

    alert("Đã gửi bài làm thành công.");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   22. MATERIAL MANAGEMENT
========================================================= */

function renderMaterialsPage() {
  return `
    <div class="app-panel">

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div>
          <h2>${isTeacher() ? "Quản lý tài liệu" : "Tài liệu học tập"}</h2>
          <p style="color:#b6accd;font-size:12px;margin-top:8px">
            ${isTeacher()
              ? "Đăng tải tài liệu và chia sẻ cho từng lớp."
              : "Xem và tải tài liệu do giáo viên cung cấp."}
          </p>
        </div>

        ${
          isTeacher()
            ? `<button class="app-btn primary" onclick="showMaterialForm()">+ Đăng tài liệu</button>`
            : ""
        }
      </div>

      <div style="margin-top:20px">
        ${renderMaterialsList()}
      </div>

    </div>
  `;
}

function renderMaterialsList() {
  if (!allMaterials.length) {
    return `<div class="app-empty">Chưa có tài liệu học tập.</div>`;
  }

  return `
    <div class="app-content-grid">
      ${allMaterials.map(material => `
        <div class="app-panel">

          <h3>${escapeHTML(material.title)}</h3>

          <p style="color:#b6accd;font-size:11px;margin-top:6px">
            ${escapeHTML(allClasses.find(c => c.id === material.class_id)?.name || "Tài liệu chung")}
          </p>

          <p style="font-size:13px;line-height:1.8;margin-top:12px">
            ${escapeHTML(material.description || "Không có mô tả.")}
          </p>

          <p style="font-size:11px;color:#b6accd;margin-top:10px">
            ${escapeHTML(material.file_name || "Tệp đính kèm")}<br>
            ${formatDate(material.created_at)}
          </p>

          <div class="app-actions" style="margin-top:15px">
            <button
              class="app-btn primary"
              onclick="downloadPrivateFile('${escapeHTML(material.file_url)}','${escapeHTML(material.file_name || "tai-lieu")}')"
            >
              Tải tài liệu
            </button>

            ${
              isTeacher()
                ? `<button class="app-btn danger" onclick="deleteMaterial('${material.id}')">Xóa</button>`
                : ""
            }
          </div>

        </div>
      `).join("")}
    </div>
  `;
}

function showMaterialForm() {
  try {
    requireTeacher();
  } catch (error) {
    alert(error.message);
    return;
  }

  showAppModal(
    "Đăng tài liệu học tập",
    `
      <form id="materialForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tên tài liệu</label>
          <input class="app-input" name="title" required>
        </div>

        <div class="app-form-field full">
          <label>Lớp nhận tài liệu</label>
          <select class="app-select" name="class_id" required>
            <option value="">Chọn lớp học</option>
            ${allClasses.map(item => `
              <option value="${item.id}">${escapeHTML(item.name)}</option>
            `).join("")}
          </select>
        </div>

        <div class="app-form-field full">
          <label>Mô tả tài liệu</label>
          <textarea class="app-textarea" name="description" rows="4"></textarea>
        </div>

        <div class="app-form-field full">
          <label>Chọn tệp tài liệu</label>
          <input class="app-input" type="file" name="material_file" required>
          <small style="color:#b6accd">Tối đa 30 MB. Có thể tải lên PDF, Word, PowerPoint, Excel, ảnh, âm thanh và các định dạng tài liệu khác.</small>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">Tải lên và đăng tài liệu</button>
        </div>

      </form>
    `,
    async () => {
      const form = $("materialForm");

      if (!form.reportValidity()) return;

      const values = Object.fromEntries(new FormData(form).entries());
      const file = form.elements.material_file.files[0];

      if (!file) {
        alert("Vui lòng chọn tệp tài liệu.");
        return;
      }

      try {
        const uploaded = await uploadPrivateFile(file, "materials");

        const payload = {
          teacher_id: currentUser.id,
          class_id: values.class_id,
          title: values.title.trim(),
          description: values.description.trim(),
          file_url: uploaded.path,
          file_name: uploaded.name,
          file_type: uploaded.type
        };

        const { error } = await supabaseClient
          .from("materials")
          .insert(payload);

        if (error) throw error;

        closeAppModal();

        await loadMaterials();
        await renderDashboardPage("materials");

        alert("Đã đăng tài liệu thành công.");

      } catch (error) {
        alert(friendlyError(error));
      }
    }
  );
}

async function deleteMaterial(materialId) {
  try {
    requireTeacher();

    if (!confirm("Bạn có chắc chắn muốn xóa tài liệu này?")) return;

    const { error } = await supabaseClient
      .from("materials")
      .delete()
      .eq("id", materialId);

    if (error) throw error;

    await loadMaterials();
    await renderDashboardPage("materials");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   23. SUBMISSIONS - TEACHER AND STUDENT
========================================================= */

function renderSubmissionsPage() {
  return `
    <div class="app-panel">

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div>
          <h2>${isTeacher() ? "Danh sách bài nộp" : "Bài làm của tôi"}</h2>
          <p style="color:#b6accd;font-size:12px;margin-top:8px">
            ${isTeacher()
              ? "Theo dõi, xem bài làm và chấm điểm cho học viên."
              : "Theo dõi trạng thái và kết quả bài tập đã gửi."}
          </p>
        </div>

        <button class="app-btn" onclick="refreshSubmissions()">↻ Làm mới</button>
      </div>

      <div style="margin-top:20px">
        ${renderSubmissionsTable(allSubmissions)}
      </div>

    </div>
  `;
}

function renderSubmissionsTable(submissions) {
  if (!submissions.length) {
    return `<div class="app-empty">Chưa có bài nộp nào.</div>`;
  }

  return `
    <div class="app-table-wrap">
      <table class="app-table">
        <thead>
          <tr>
            <th>Bài tập</th>
            ${isTeacher() ? "<th>Học viên</th>" : ""}
            <th>Ngày nộp</th>
            <th>Trạng thái</th>
            <th>Điểm</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          ${submissions.map(submission => {
            const assignment = allAssignments.find(
              item => item.id === submission.assignment_id
            );

            const student = allStudents.find(
              item => item.id === submission.student_id
            );

            return `
              <tr>
                <td>${escapeHTML(assignment?.title || "Bài tập đã xóa")}</td>

                ${
                  isTeacher()
                    ? `<td>${escapeHTML(student?.full_name || submission.student_id)}</td>`
                    : ""
                }

                <td>${formatDateTime(submission.submitted_at)}</td>
                <td>${statusBadge(submission.status)}</td>
                <td>${submission.score === null ? "Chưa chấm" : escapeHTML(submission.score)}</td>

                <td>
                  <button class="app-btn primary" onclick="viewSubmission('${submission.id}')">
                    ${isTeacher() ? "Xem và chấm" : "Xem bài"}
                  </button>
                </td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

async function refreshSubmissions() {
  try {
    await loadSubmissions();
    await renderDashboardPage("submissions");
  } catch (error) {
    alert(friendlyError(error));
  }
}

function viewAssignmentSubmissions(assignmentId) {
  const assignment = allAssignments.find(item => item.id === assignmentId);

  const submissions = allSubmissions.filter(item =>
    item.assignment_id === assignmentId
  );

  showAppModal(
    "Bài nộp: " + (assignment?.title || ""),
    renderSubmissionsTable(submissions)
  );
}

function viewSubmission(submissionId) {
  const submission = allSubmissions.find(item => item.id === submissionId);

  if (!submission) {
    alert("Không tìm thấy bài nộp.");
    return;
  }

  const assignment = allAssignments.find(
    item => item.id === submission.assignment_id
  );

  const student = allStudents.find(
    item => item.id === submission.student_id
  );

  const answers = parseJson(submission.answers, {});
  const files = Array.isArray(submission.file_urls)
    ? submission.file_urls
    : parseJson(submission.file_urls, []);

  showAppModal(
    "Chi tiết bài nộp",
    `
      <div class="app-panel" style="margin-bottom:15px">
        <h3>${escapeHTML(assignment?.title || "Bài tập")}</h3>

        ${
          isTeacher()
            ? `<p style="margin-top:8px">Học viên: ${escapeHTML(student?.full_name || submission.student_id)}</p>`
            : ""
        }

        <p style="margin-top:8px;color:#b6accd;font-size:12px">
          Ngày nộp: ${formatDateTime(submission.submitted_at)}
        </p>
      </div>

      <div class="app-panel" style="margin-bottom:15px">
        <h3>Nội dung bài làm</h3>

        <pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;line-height:1.8;margin-top:12px">${escapeHTML(JSON.stringify(answers, null, 2))}</pre>
      </div>

      <div class="app-panel" style="margin-bottom:15px">
        <h3>Tệp đính kèm</h3>

        ${
          files.length
            ? files.map(file => {
                const item = typeof file === "string"
                  ? { path: file, name: file }
                  : file;

                return `
                  <div style="margin-top:10px">
                    ${renderFileLink(item, "Mở tệp")}
                  </div>
                `;
              }).join("")
            : `<p style="color:#b6accd;margin-top:10px">Không có tệp đính kèm.</p>`
        }
      </div>

      ${
        isTeacher()
          ? `
            <form id="gradeSubmissionForm" class="app-form-grid">

              <div class="app-form-field">
                <label>Điểm</label>
                <input
                  class="app-input"
                  type="number"
                  name="score"
                  min="0"
                  step="0.5"
                  value="${escapeHTML(submission.score ?? "")}"
                  required
                >
              </div>

              <div class="app-form-field full">
                <label>Nhận xét của giáo viên</label>
                <textarea class="app-textarea" name="feedback" rows="4">${escapeHTML(submission.feedback || "")}</textarea>
              </div>

              <div class="app-form-field full">
                <button class="app-btn primary" type="submit">Lưu điểm và nhận xét</button>
              </div>

            </form>
          `
          : `
            <div class="app-panel">
              <h3>Kết quả chấm bài</h3>
              <p style="margin-top:10px">Điểm: ${submission.score === null ? "Chưa có" : escapeHTML(submission.score)}</p>
              <p style="margin-top:10px">Nhận xét: ${escapeHTML(submission.feedback || "Chưa có nhận xét.")}</p>
            </div>
          `
      }
    `,
    isTeacher()
      ? async () => {
          await gradeSubmission(submission.id);
        }
      : null
  );
}

async function gradeSubmission(submissionId) {
  try {
    requireTeacher();

    const form = $("gradeSubmissionForm");

    if (!form || !form.reportValidity()) return;

    const values = Object.fromEntries(new FormData(form).entries());

    const { error } = await supabaseClient
      .from("submissions")
      .update({
        score: Number(values.score),
        feedback: values.feedback.trim(),
        status: "graded",
        graded_at: new Date().toISOString()
      })
      .eq("id", submissionId);

    if (error) throw error;

    closeAppModal();

    await loadSubmissions();
    await renderDashboardPage("submissions");

    alert("Đã lưu điểm và nhận xét.");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   24. WEBSITE CONTENT MANAGEMENT
========================================================= */

const WEBSITE_SECTION_LABELS = {
  homepage_hero: "Trang chủ - Banner giới thiệu",
  teacher_profile: "Hồ sơ giáo viên",
  homepage_about: "Giới thiệu website",
  homepage_achievements: "Thành tựu",
  homepage_contact: "Thông tin liên hệ",
  homepage_courses: "Giới thiệu khóa học"
};

function renderWebsiteManagementPage() {
  if (!isAdmin()) {
    return `<div class="app-notice">Bạn không có quyền truy cập khu vực này.</div>`;
  }

  return `
    <div class="app-panel" style="margin-bottom:20px">

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div>
          <h2>✧ Quản lý nội dung website</h2>
          <p style="color:#b6accd;font-size:12px;line-height:1.8;margin-top:8px">
            Quản lý hồ sơ giáo viên, nội dung trang chủ, thành tựu,
            khóa học và thông tin liên hệ.
          </p>
        </div>

        <button class="app-btn" onclick="refreshWebsiteContent()">↻ Làm mới</button>
      </div>

      <div class="app-notice" style="margin-top:18px">
        Nội dung bản nháp chưa được công khai.
      </div>

    </div>

    <div class="app-content-grid">
      ${Object.keys(WEBSITE_SECTION_LABELS).map(sectionKey => {
        const item = allWebsiteContent.find(
          content => content.section_key === sectionKey
        );

        return `
          <div class="app-panel">

            <div style="display:flex;justify-content:space-between;gap:12px">
              <h3>${escapeHTML(WEBSITE_SECTION_LABELS[sectionKey])}</h3>
              ${item?.is_published ? statusBadge("published") : statusBadge("draft")}
            </div>

            <p style="font-size:12px;color:#d9d1eb;line-height:1.9;margin-top:14px">
              <strong>Tiêu đề:</strong> ${escapeHTML(item?.title || "Chưa nhập")}<br>
              <strong>Tiêu đề phụ:</strong> ${escapeHTML(item?.subtitle || "Chưa nhập")}<br>
              <strong>Nội dung:</strong> ${escapeHTML(item?.content || "Chưa nhập")}
            </p>

            <div class="app-actions" style="margin-top:16px">
              ${
                item
                  ? `<button class="app-btn primary" onclick="editWebsiteContent('${sectionKey}')">Chỉnh sửa</button>
                     <button class="app-btn" onclick="toggleWebsitePublish('${sectionKey}')">${item.is_published ? "Ẩn nội dung" : "Công khai"}</button>`
                  : `<span>Chưa có dữ liệu trong website_content.</span>`
              }
            </div>

          </div>
        `;
      }).join("")}
    </div>
  `;
}

async function refreshWebsiteContent() {
  try {
    await loadWebsiteContent();
    await renderDashboardPage("website");
  } catch (error) {
    alert(friendlyError(error));
  }
}

function websiteArrayToText(value) {
  if (!Array.isArray(value)) return "";

  return value.map(item => {
    if (typeof item === "string") return item;
    return item?.url || item?.title || "";
  }).filter(Boolean).join("\n");
}

function websiteTextToArray(value) {
  return String(value || "")
    .split("\n")
    .map(item => item.trim())
    .filter(Boolean);
}

function editWebsiteContent(sectionKey) {
  if (!isAdmin()) {
    alert("Chỉ Admin mới được chỉnh sửa nội dung website.");
    return;
  }

  const item = allWebsiteContent.find(
    content => content.section_key === sectionKey
  );

  if (!item) {
    alert("Không tìm thấy dữ liệu khu vực này trong website_content.");
    return;
  }

  const extraData = item.extra_data || {};

  showAppModal(
    "Chỉnh sửa: " + (WEBSITE_SECTION_LABELS[sectionKey] || sectionKey),
    `
      <form id="websiteContentForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tiêu đề</label>
          <input class="app-input" name="title" value="${escapeHTML(item.title || "")}">
        </div>

        <div class="app-form-field full">
          <label>Tiêu đề phụ</label>
          <input class="app-input" name="subtitle" value="${escapeHTML(item.subtitle || "")}">
        </div>

        <div class="app-form-field full">
          <label>Nội dung</label>
          <textarea class="app-textarea" name="content" rows="6">${escapeHTML(item.content || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <label>Ảnh đại diện / Ảnh nội dung (URL)</label>
          <input class="app-input" name="image_url" type="url" value="${escapeHTML(item.image_url || "")}">
        </div>

        <div class="app-form-field">
          <label>Chữ trên nút</label>
          <input class="app-input" name="button_text" value="${escapeHTML(item.button_text || "")}">
        </div>

        <div class="app-form-field">
          <label>Liên kết nút</label>
          <input class="app-input" name="button_url" type="url" value="${escapeHTML(item.button_url || "")}">
        </div>

        <div class="app-form-field full">
          <label>Dữ liệu bổ sung (JSON)</label>
          <textarea class="app-textarea" name="extra_data" rows="8">${escapeHTML(JSON.stringify(extraData, null, 2))}</textarea>
        </div>

        <div class="app-form-field full">
          <label>
            <input type="checkbox" name="is_published" ${item.is_published ? "checked" : ""}>
            Công khai nội dung
          </label>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">Lưu nội dung</button>
        </div>

      </form>
    `,
    async () => {
      const form = $("websiteContentForm");

      if (!form.reportValidity()) return;

      const values = Object.fromEntries(new FormData(form).entries());

      let extraData;

      try {
        extraData = JSON.parse(values.extra_data || "{}");

        if (
          extraData === null ||
          Array.isArray(extraData) ||
          typeof extraData !== "object"
        ) {
          throw new Error("Dữ liệu bổ sung phải là JSON object.");
        }
      } catch (error) {
        alert("JSON không hợp lệ: " + error.message);
        return;
      }

      const imageUrl = values.image_url.trim();
      const buttonUrl = values.button_url.trim();

      if (imageUrl && !safeUrl(imageUrl)) {
        alert("Đường dẫn hình ảnh không hợp lệ.");
        return;
      }

      if (buttonUrl && !safeUrl(buttonUrl)) {
        alert("Đường dẫn nút không hợp lệ.");
        return;
      }

      try {
        const { error } = await supabaseClient
          .from("website_content")
          .update({
            title: values.title.trim(),
            subtitle: values.subtitle.trim(),
            content: values.content.trim(),
            image_url: imageUrl || null,
            button_text: values.button_text.trim(),
            button_url: buttonUrl || null,
            extra_data: extraData,
            is_published: form.elements.is_published.checked,
            updated_at: new Date().toISOString()
          })
          .eq("section_key", sectionKey);

        if (error) throw error;

        closeAppModal();

        await loadWebsiteContent();
        await renderDashboardPage("website");

        alert("Đã lưu nội dung website.");

      } catch (error) {
        alert(friendlyError(error));
      }
    }
  );
}

async function toggleWebsitePublish(sectionKey) {
  try {
    if (!isAdmin()) {
      throw new Error("Chỉ Admin mới được thay đổi trạng thái công khai.");
    }

    const item = allWebsiteContent.find(
      content => content.section_key === sectionKey
    );

    if (!item) throw new Error("Không tìm thấy nội dung.");

    const nextStatus = !item.is_published;

    if (!confirm(nextStatus ? "Công khai nội dung này?" : "Ẩn nội dung này?")) {
      return;
    }

    const { error } = await supabaseClient
      .from("website_content")
      .update({
        is_published: nextStatus,
        updated_at: new Date().toISOString()
      })
      .eq("section_key", sectionKey);

    if (error) throw error;

    await loadWebsiteContent();
    await renderDashboardPage("website");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   25. ACCOUNT SETTINGS
========================================================= */

function renderSettingsPage() {
  return `
    <div class="app-panel">

      <h2>Thông tin tài khoản</h2>

      <form id="profileForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Họ và tên</label>
          <input
            class="app-input"
            name="full_name"
            value="${escapeHTML(currentProfile?.full_name || "")}"
            required
          >
        </div>

        <div class="app-form-field full">
          <label>Email</label>
          <input
            class="app-input"
            value="${escapeHTML(currentProfile?.email || currentUser?.email || "")}"
            disabled
          >
        </div>

        <div class="app-form-field full">
          <label>Vai trò</label>
          <input
            class="app-input"
            value="${isAdmin() ? "Quản trị viên" : isTeacher() ? "Giáo viên" : "Học viên"}"
            disabled
          >
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">Cập nhật thông tin</button>
        </div>

      </form>

    </div>
  `;
}

async function updateProfile(event) {
  event.preventDefault();

  const form = event.target;
  const fullName = new FormData(form).get("full_name")?.trim();

  if (!fullName) {
    alert("Vui lòng nhập họ tên.");
    return;
  }

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .update({
        full_name: fullName,
        updated_at: new Date().toISOString()
      })
      .eq("id", currentUser.id)
      .select()
      .single();

    if (error) throw error;

    currentProfile = data;

    await renderDashboardPage("settings");

    alert("Cập nhật thông tin thành công.");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   26. APP MODAL
========================================================= */

function showAppModal(title, content, callback = null) {
  closeAppModal();

  const modal = document.createElement("div");

  modal.id = "appModal";
  modal.className = "app-modal active";

  modal.innerHTML = `
    <div class="app-modal-content">

      <div class="app-modal-header">
        <h2>${escapeHTML(title)}</h2>

        <button
          class="app-modal-close"
          type="button"
          onclick="closeAppModal()"
        >
          ×
        </button>
      </div>

      <div id="appModalBody">
        ${content}
      </div>

    </div>
  `;

  modal.addEventListener("click", event => {
    if (event.target === modal) closeAppModal();
  });

  document.body.appendChild(modal);

  const form = modal.querySelector("form");

  if (form && callback) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      await callback();
    });
  }
}

function closeAppModal() {
  $("appModal")?.remove();
}


/* =========================================================
   27. LOGOUT
========================================================= */

async function logout() {
  if (!confirm("Bạn có chắc chắn muốn đăng xuất?")) return;

  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) throw error;

    currentUser = null;
    currentProfile = null;

    allStudents = [];
    allCourses = [];
    allClasses = [];
    allSchedules = [];
    allWebsiteContent = [];

    allAssignments = [];
    allMaterials = [];
    allSubmissions = [];

    studentClassIds = [];

    closeAppModal();
    restorePublicPage();

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   28. MOBILE NAVIGATION
========================================================= */

function setupMobileMenu() {
  const toggle = $("menuToggle");
  const nav = $("mainNav");

  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("active");

    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      nav.classList.remove("active");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
}


/* =========================================================
   29. GLOBAL EVENT LISTENERS
========================================================= */

function setupGlobalEvents() {
  const modal = $("loginModal");

  if (modal) {
    modal.addEventListener("click", event => {
      if (event.target === modal) closeAuthModal();
    });
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeAuthModal();
      closeAppModal();
    }
  });

  document.addEventListener("submit", event => {
    if (event.target?.id === "profileForm") {
      updateProfile(event);
    }
  });
}


/* =========================================================
   30. FOOTER YEAR
========================================================= */

function updateFooterYear() {
  setText("currentYear", new Date().getFullYear());
}


/* =========================================================
   31. SUPABASE AUTH STATE
========================================================= */

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    currentUser = null;
    currentProfile = null;
  }
});


/* =========================================================
   32. EXPORT FUNCTIONS
========================================================= */

window.openAuthModal = openAuthModal;
window.closeAuthModal = closeAuthModal;
window.renderAuthPanel = renderAuthPanel;

window.navigateDashboard = navigateDashboard;
window.logout = logout;

window.refreshStudents = refreshStudents;
window.filterStudents = filterStudents;
window.updateStudentStatus = updateStudentStatus;

window.showCourseForm = showCourseForm;
window.deleteCourse = deleteCourse;

window.showClassForm = showClassForm;
window.deleteClass = deleteClass;
window.showClassMembers = showClassMembers;
window.addStudentToClass = addStudentToClass;
window.removeStudentFromClass = removeStudentFromClass;

window.showScheduleForm = showScheduleForm;
window.deleteSchedule = deleteSchedule;

window.showAssignmentForm = showAssignmentForm;
window.deleteAssignment = deleteAssignment;
window.openAssignment = openAssignment;
window.viewAssignmentSubmissions = viewAssignmentSubmissions;

window.showMaterialForm = showMaterialForm;
window.deleteMaterial = deleteMaterial;

window.refreshSubmissions = refreshSubmissions;
window.viewSubmission = viewSubmission;

window.openPrivateFile = openPrivateFile;
window.downloadPrivateFile = downloadPrivateFile;

window.refreshWebsiteContent = refreshWebsiteContent;
window.editWebsiteContent = editWebsiteContent;
window.toggleWebsitePublish = toggleWebsitePublish;

window.showAppModal = showAppModal;
window.closeAppModal = closeAppModal;


/* =========================================================
   33. INITIALIZATION
========================================================= */

document.addEventListener("DOMContentLoaded", async () => {
  updateFooterYear();

  setupMobileMenu();
  setupGlobalEvents();

  await checkExistingSession();

  console.log("QUYNH HANZII WORLD initialized.");
});
