
/* =========================================================
   QUYNH HANZII WORLD
   APP.JS
   SUPABASE + AUTHENTICATION + DASHBOARD
   STUDENTS + COURSES + CLASSES + SCHEDULES
   ADMIN WEBSITE CONTENT MANAGEMENT
========================================================= */


/* =========================================================
   1. SUPABASE CONFIGURATION
========================================================= */

const SUPABASE_URL = "https://auhbjqdvfmyjllqqnmbf.supabase.co";

const SUPABASE_ANON_KEY =
  "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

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
let studentClassIds = [];

let allWebsiteContent = [];

let currentDashboardPage = "overview";
let currentAuthMode = "login";

let appModalCallback = null;


/* =========================================================
   3. BASIC HELPERS
========================================================= */

const $ = (id) => document.getElementById(id);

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

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return escapeHTML(value);

  return date.toLocaleDateString("vi-VN");
}

function formatTime(value) {
  if (!value) return "—";
  return String(value).slice(0, 5);
}

function friendlyError(error) {
  const message = error?.message || "Đã xảy ra lỗi.";

  if (message.includes("Invalid login credentials")) {
    return "Email hoặc mật khẩu không chính xác.";
  }

  if (message.includes("User already registered")) {
    return "Email này đã được đăng ký.";
  }

  if (message.includes("duplicate key")) {
    return "Dữ liệu này đã tồn tại.";
  }

  if (
    message.includes("row-level security") ||
    message.includes("permission denied")
  ) {
    return "Bạn chưa được cấp quyền thực hiện thao tác này.";
  }

  return message;
}

function setButtonLoading(button, loading, originalText = "Xác nhận") {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "Đang xử lý..." : originalText;
}

function safeUrl(value) {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch (_) {
    return "";
  }

  return "";
}

function isTeacher() {
  return ["teacher", "admin"].includes(
    String(currentProfile?.role || "").toLowerCase()
  );
}

function isAdmin() {
  return (
    String(currentProfile?.role || "").toLowerCase() === "admin"
  );
}

function isApprovedStudent() {
  return (
    String(currentProfile?.role || "").toLowerCase() === "student" &&
    String(currentProfile?.approval_status || "").toLowerCase() === "approved"
  );
}


/* =========================================================
   4. AUTH MODAL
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
        <label for="studentLoginEmail">Email</label>
        <input
          id="studentLoginEmail"
          type="email"
          placeholder="Nhập email của bạn"
          autocomplete="email"
          required
        >
      </div>

      <div class="auth-field">
        <label for="studentLoginPassword">Mật khẩu</label>
        <input
          id="studentLoginPassword"
          type="password"
          placeholder="Nhập mật khẩu"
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
        <label for="teacherLoginEmail">Email giáo viên</label>
        <input
          id="teacherLoginEmail"
          type="email"
          placeholder="Nhập email"
          autocomplete="username"
          required
        >
      </div>

      <div class="auth-field">
        <label for="teacherLoginPassword">Mật khẩu</label>
        <input
          id="teacherLoginPassword"
          type="password"
          placeholder="Nhập mật khẩu"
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
        <label for="registerName">Họ và tên</label>
        <input
          id="registerName"
          type="text"
          placeholder="Nhập họ và tên"
          autocomplete="name"
          required
        >
      </div>

      <div class="auth-field">
        <label for="registerEmail">Email</label>
        <input
          id="registerEmail"
          type="email"
          placeholder="Nhập email"
          autocomplete="email"
          required
        >
      </div>

      <div class="auth-field">
        <label for="registerPassword">Mật khẩu</label>
        <input
          id="registerPassword"
          type="password"
          placeholder="Ít nhất 6 ký tự"
          minlength="6"
          autocomplete="new-password"
          required
        >
      </div>

      <div class="auth-field">
        <label for="registerConfirmPassword">Nhập lại mật khẩu</label>
        <input
          id="registerConfirmPassword"
          type="password"
          placeholder="Nhập lại mật khẩu"
          minlength="6"
          autocomplete="new-password"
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
  const studentForm = $("studentLoginForm");
  const teacherForm = $("teacherLoginForm");
  const registerForm = $("studentRegisterForm");

  if (studentForm) {
    studentForm.addEventListener("submit", loginStudent);
  }

  if (teacherForm) {
    teacherForm.addEventListener("submit", loginTeacher);
  }

  if (registerForm) {
    registerForm.addEventListener("submit", registerStudent);
  }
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
      throw new Error("Không thể tạo tài khoản. Vui lòng thử lại.");
    }

    if (!data.session) {
      showMessage(
        "Đăng ký thành công! Hãy kiểm tra email để xác nhận tài khoản. Sau đó chờ giáo viên duyệt.",
        "success"
      );
    } else {
      showMessage(
        "Đăng ký thành công! Tài khoản đang chờ giáo viên phê duyệt.",
        "success"
      );

      await supabaseClient.auth.signOut();
    }

    event.target.reset();

  } catch (error) {
    showMessage(friendlyError(error));
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Đăng ký tài khoản";
    }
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
    if (button) {
      button.disabled = false;
      button.textContent = "Đăng nhập học viên";
    }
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
    if (button) {
      button.disabled = false;
      button.textContent = "Đăng nhập giáo viên";
    }
  }
}


/* =========================================================
   7. LOAD PROFILE
========================================================= */

async function loadUserProfile(user, expectedRole = null) {
  const { data: profile, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    throw new Error(
      "Không tìm thấy hồ sơ người dùng. Vui lòng liên hệ giáo viên quản trị."
    );
  }

  currentUser = user;
  currentProfile = profile;

  const role = String(profile.role || "").toLowerCase();

  if (expectedRole === "teacher" && !["teacher", "admin"].includes(role)) {
    throw new Error("Tài khoản này không có quyền truy cập khu vực giáo viên.");
  }

  if (expectedRole === "student" && role !== "student") {
    throw new Error("Vui lòng sử dụng mục đăng nhập phù hợp với tài khoản.");
  }

  if (role === "student") {
    const status = String(profile.approval_status || "").toLowerCase();

    if (status !== "approved") {
      await supabaseClient.auth.signOut();

      currentUser = null;
      currentProfile = null;

      if (status === "rejected") {
        throw new Error("Tài khoản của bạn chưa được chấp thuận.");
      }

      throw new Error("Tài khoản đang chờ giáo viên phê duyệt.");
    }

    closeAuthModal();
    await openStudentDashboard();
    return;
  }

  if (["teacher", "admin"].includes(role)) {
    closeAuthModal();
    await openTeacherDashboard();
    return;
  }

  throw new Error("Tài khoản chưa được cấp quyền truy cập.");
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

  const dashboard = $("appDashboard");

  if (dashboard) dashboard.remove();

  document.body.style.overflow = "";
}

function createDashboard(role) {
  hidePublicPage();

  let dashboard = $("appDashboard");

  if (dashboard) dashboard.remove();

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
        ...(admin
          ? [["website", "✧", "Quản lý giao diện website"]]
          : []),
        ["settings", "⚙", "Tài khoản"]
      ]
    : [
        ["overview", "⌂", "Tổng quan"],
        ["mycourses", "▤", "Khóa học của tôi"],
        ["myschedules", "◷", "Lịch học"],
        ["assignments", "✎", "Bài tập"],
        ["materials", "▧", "Tài liệu"],
        ["settings", "⚙", "Tài khoản"]
      ];

  dashboard = document.createElement("div");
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
   10. OPEN DASHBOARDS
========================================================= */

async function openTeacherDashboard() {
  const role = String(currentProfile?.role || "teacher").toLowerCase();

  createDashboard(role);

  await Promise.all([
    loadStudents(),
    loadCourses(),
    loadClasses(),
    loadSchedules()
  ]);

  await renderDashboardPage("overview");
}

async function openStudentDashboard() {
  createDashboard("student");

  await loadStudentData();

  await renderDashboardPage("overview");
}


/* =========================================================
   11. DASHBOARD NAVIGATION
========================================================= */

async function navigateDashboard(page) {
  if (page === "website" && !isAdmin()) {
    alert("Bạn không có quyền truy cập khu vực quản lý giao diện website.");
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
  if (page === "website" && !isAdmin()) {
    const content = $("dashboardContent");

    if (content) {
      content.innerHTML = `
        <div class="app-notice">
          Bạn không có quyền truy cập khu vực này.
        </div>
      `;
    }

    return;
  }

  const titles = {
    overview: ["Tổng quan", "Chào mừng đến với QUYNH HANZII WORLD."],
    students: ["Quản lý học viên", "Theo dõi và phê duyệt tài khoản học viên."],
    courses: ["Quản lý khóa học", "Tạo và quản lý các khóa học tiếng Trung."],
    classes: ["Quản lý lớp học", "Tổ chức lớp và danh sách thành viên."],
    schedules: ["Lịch học", "Quản lý lịch học của các lớp."],
    mycourses: ["Khóa học của tôi", "Các khóa học bạn đang tham gia."],
    myschedules: ["Lịch học của tôi", "Theo dõi thời gian học tập."],
    assignments: ["Bài tập", "Khu vực bài tập học tập."],
    materials: ["Tài liệu", "Khu vực tài liệu học tập."],
    submissions: ["Bài nộp", "Theo dõi bài làm của học viên."],
    website: ["Quản lý giao diện website", "Chỉnh sửa nội dung website QUYNH HANZII WORLD."],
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
        content.innerHTML = renderStudentsPage();
        break;

      case "courses":
        content.innerHTML = renderCoursesPage();
        break;

      case "classes":
        content.innerHTML = renderClassesPage();
        break;

      case "schedules":
        content.innerHTML = renderSchedulesPage();
        break;

      case "mycourses":
        content.innerHTML = renderStudentCoursesPage();
        break;

      case "myschedules":
        content.innerHTML = renderStudentSchedulesPage();
        break;

      case "assignments":
        content.innerHTML = renderComingSoon("Bài tập");
        break;

      case "materials":
        content.innerHTML = renderComingSoon("Tài liệu học tập");
        break;

      case "submissions":
        content.innerHTML = renderComingSoon("Bài nộp");
        break;

      case "website":
        if (!isAdmin()) {
          throw new Error("Bạn không có quyền quản lý nội dung website.");
        }

        await loadWebsiteContent();

        if (currentDashboardPage === "website") {
          content.innerHTML = renderWebsiteManagementPage();
        }
        break;

      case "settings":
        content.innerHTML = renderSettingsPage();
        break;

      default:
        content.innerHTML = renderComingSoon("Nội dung");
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
   12. LOAD TEACHER DATA
========================================================= */

async function loadStudents() {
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
  const { data, error } = await supabaseClient
    .from("classes")
    .select("*")
    .order("created_at", { ascending: false });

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


/* =========================================================
   13. LOAD STUDENT DATA
========================================================= */

async function loadStudentData() {
  const { data: memberships, error } = await supabaseClient
    .from("class_students")
    .select("class_id")
    .eq("student_id", currentUser.id);

  if (error) throw error;

  studentClassIds = [...new Set(
    (memberships || []).map(item => item.class_id)
  )];

  if (studentClassIds.length === 0) {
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

  if (courseIds.length > 0) {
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


/* =========================================================
   14. TEACHER OVERVIEW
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
        <span>Đã phê duyệt</span>
        <strong>${approved}</strong>
        <small>Học viên được truy cập</small>
      </div>

      <div class="app-stat">
        <span>Khóa học</span>
        <strong>${allCourses.length}</strong>
        <small>Khóa học hiện có</small>
      </div>

    </div>

    <div class="app-content-grid">

      <div class="app-panel">
        <h2>✦ Quản lý nhanh</h2>

        <div class="app-actions">
          <button class="app-btn primary" onclick="navigateDashboard('students')">
            Duyệt học viên
          </button>

          <button class="app-btn" onclick="navigateDashboard('courses')">
            Thêm khóa học
          </button>

          <button class="app-btn" onclick="navigateDashboard('classes')">
            Tạo lớp học
          </button>

          <button class="app-btn" onclick="navigateDashboard('schedules')">
            Tạo lịch học
          </button>

          ${
            isAdmin()
              ? `
                <button class="app-btn" onclick="navigateDashboard('website')">
                  ✧ Quản lý giao diện website
                </button>
              `
              : ""
          }
        </div>
      </div>

      <div class="app-panel">
        <h2>✦ Thông tin hệ thống</h2>

        <p style="color:#b6accd;font-size:12px;line-height:2">
          QUYNH HANZII WORLD<br>
          Hệ thống quản lý học tập trực tuyến.<br>
          Giáo viên có thể quản lý học viên, khóa học,
          lớp học và lịch học tại đây.
        </p>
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


/* =========================================================
   15. STUDENT OVERVIEW
========================================================= */

function renderStudentOverview() {
  const nextSchedule = allSchedules.find(schedule => {
    return !schedule.study_date ||
      new Date(schedule.study_date) >= new Date(new Date().toDateString());
  });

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
        <span>Lịch học</span>
        <strong>${allSchedules.length}</strong>
        <small>Lịch đã được tạo</small>
      </div>

      <div class="app-stat">
        <span>Trạng thái</span>
        <strong style="font-size:18px">Đang học</strong>
        <small>Tài khoản đã phê duyệt</small>
      </div>

    </div>

    <div class="app-content-grid">

      <div class="app-panel">
        <h2>Chào mừng bạn!</h2>

        <p style="color:#b6accd;font-size:12px;line-height:2">
          Chúc bạn có những giờ học thật hiệu quả
          tại QUYNH HANZII WORLD.
        </p>

        <div class="app-actions" style="margin-top:18px">
          <button class="app-btn primary" onclick="navigateDashboard('mycourses')">
            Khóa học của tôi
          </button>

          <button class="app-btn" onclick="navigateDashboard('myschedules')">
            Xem lịch học
          </button>
        </div>
      </div>

      <div class="app-panel">
        <h2>Lịch học tiếp theo</h2>

        ${
          nextSchedule
            ? `
              <p style="color:#b6accd;font-size:12px;line-height:2">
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
   16. STATUS BADGE
========================================================= */

function statusBadge(status) {
  const value = String(status || "pending").toLowerCase();

  const labels = {
    pending: "Chờ duyệt",
    approved: "Đã duyệt",
    rejected: "Từ chối",
    active: "Đang hoạt động",
    inactive: "Ngừng hoạt động"
  };

  const label = labels[value] || value;

  return `
    <span class="app-badge ${escapeHTML(value)}">
      ${escapeHTML(label)}
    </span>
  `;
}

/* =========================================================
   17. STUDENT MANAGEMENT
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
    return `
      <div class="app-empty">Không tìm thấy học viên.</div>
    `;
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
                    ? `
                      <button
                        class="app-btn success"
                        onclick="updateStudentStatus('${student.id}','approved')"
                      >
                        Duyệt
                      </button>
                    `
                    : ""
                }

                ${
                  student.approval_status !== "rejected"
                    ? `
                      <button
                        class="app-btn danger"
                        onclick="updateStudentStatus('${student.id}','rejected')"
                      >
                        Từ chối
                      </button>
                    `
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

  const table = $("studentsTable");

  if (table) {
    table.innerHTML = renderStudentsTable(filtered);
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
  if (!isTeacher()) return;

  const action = status === "approved" ? "phê duyệt" : "từ chối";

  if (!confirm(`Bạn có chắc chắn muốn ${action} học viên này?`)) {
    return;
  }

  try {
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
   18. COURSE MANAGEMENT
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

      <div id="coursesTable">
        ${renderCoursesTable(allCourses)}
      </div>

    </div>
  `;
}

function renderCoursesTable(courses) {
  if (!courses.length) {
    return `
      <div class="app-empty">Chưa có khóa học. Hãy tạo khóa học đầu tiên.</div>
    `;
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
                <button
                  class="app-btn"
                  onclick="showCourseForm('${course.id}')"
                >
                  Sửa
                </button>

                <button
                  class="app-btn danger"
                  onclick="deleteCourse('${course.id}')"
                >
                  Xóa
                </button>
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
            <option value="active" ${course?.status === "active" ? "selected" : ""}>
              Đang hoạt động
            </option>
            <option value="inactive" ${course?.status === "inactive" ? "selected" : ""}>
              Ngừng hoạt động
            </option>
          </select>
        </div>

        <div class="app-form-field full">
          <label>Mô tả khóa học</label>
          <textarea class="app-textarea" name="description">${escapeHTML(course?.description || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">
            Lưu khóa học
          </button>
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
        teacher_id: course?.teacher_id || currentUser.id,
        updated_at: new Date().toISOString()
      };

      try {
        let result;

        if (courseId) {
          result = await supabaseClient
            .from("courses")
            .update(payload)
            .eq("id", courseId);
        } else {
          result = await supabaseClient
            .from("courses")
            .insert(payload);
        }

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
   19. CLASS MANAGEMENT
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

      <div id="classesTable">
        ${renderClassesTable(allClasses)}
      </div>

    </div>
  `;
}

function renderClassesTable(classes) {
  if (!classes.length) {
    return `
      <div class="app-empty">Chưa có lớp học nào.</div>
    `;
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
                  <button class="app-btn" onclick="showClassForm('${item.id}')">
                    Sửa
                  </button>

                  <button class="app-btn" onclick="showClassMembers('${item.id}')">
                    Học viên
                  </button>

                  <button class="app-btn danger" onclick="deleteClass('${item.id}')">
                    Xóa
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

function showClassForm(classId = null) {
  const item = allClasses.find(c => c.id === classId);

  showAppModal(
    item ? "Chỉnh sửa lớp học" : "Tạo lớp học",
    `
      <form id="classForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tên lớp học</label>
          <input
            class="app-input"
            name="name"
            value="${escapeHTML(item?.name || "")}"
            required
          >
        </div>

        <div class="app-form-field full">
          <label>Khóa học</label>
          <select class="app-select" name="course_id">
            <option value="">Chưa chọn khóa học</option>

            ${allCourses.map(course => `
              <option
                value="${course.id}"
                ${item?.course_id === course.id ? "selected" : ""}
              >
                ${escapeHTML(course.name)}
              </option>
            `).join("")}
          </select>
        </div>

        <div class="app-form-field">
          <label>Trạng thái</label>
          <select class="app-select" name="status">
            <option value="active" ${item?.status === "active" ? "selected" : ""}>
              Đang hoạt động
            </option>
            <option value="inactive" ${item?.status === "inactive" ? "selected" : ""}>
              Ngừng hoạt động
            </option>
          </select>
        </div>

        <div class="app-form-field full">
          <label>Mô tả</label>
          <textarea class="app-textarea" name="description">${escapeHTML(item?.description || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">
            Lưu lớp học
          </button>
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
        let result;

        if (classId) {
          result = await supabaseClient
            .from("classes")
            .update(payload)
            .eq("id", classId);
        } else {
          result = await supabaseClient
            .from("classes")
            .insert(payload);
        }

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
   20. CLASS MEMBERS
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
              : `<p style="margin-top:10px;color:#b6accd;font-size:12px">Không có học viên đã duyệt nào chưa tham gia lớp.</p>`
          }
        </div>

        <div class="app-panel">
          <h3>Danh sách thành viên (${members.length})</h3>

          ${
            members.length
              ? `
                <div class="app-table-wrap" style="margin-top:12px">
                  <table class="app-table">
                    <thead>
                      <tr>
                        <th>Họ tên</th>
                        <th>Email</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>

                    <tbody>
                      ${members.map(student => `
                        <tr>
                          <td>${escapeHTML(student.full_name)}</td>
                          <td>${escapeHTML(student.email)}</td>
                          <td>
                            <button
                              class="app-btn danger"
                              onclick="removeStudentFromClass('${classId}','${student.id}')"
                            >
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
   21. SCHEDULE MANAGEMENT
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
    return `
      <div class="app-empty">Chưa có lịch học nào.</div>
    `;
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
            <th>Thao tác</th>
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
                <td>
                  ${formatTime(schedule.start_time)}
                  -
                  ${formatTime(schedule.end_time)}
                </td>
                <td>${escapeHTML(schedule.learning_mode || "—")}</td>

                <td>
                  <button class="app-btn" onclick="showScheduleForm('${schedule.id}')">
                    Sửa
                  </button>

                  <button class="app-btn danger" onclick="deleteSchedule('${schedule.id}')">
                    Xóa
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

function showScheduleForm(scheduleId = null) {
  const schedule = allSchedules.find(item => item.id === scheduleId);

  showAppModal(
    schedule ? "Chỉnh sửa lịch học" : "Tạo lịch học",
    `
      <form id="scheduleForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tên buổi học</label>
          <input
            class="app-input"
            name="title"
            value="${escapeHTML(schedule?.title || "")}"
            required
          >
        </div>

        <div class="app-form-field full">
          <label>Lớp học</label>

          <select class="app-select" name="class_id" required>
            <option value="">Chọn lớp học</option>

            ${allClasses.map(item => `
              <option
                value="${item.id}"
                ${schedule?.class_id === item.id ? "selected" : ""}
              >
                ${escapeHTML(item.name)}
              </option>
            `).join("")}
          </select>
        </div>

        <div class="app-form-field">
          <label>Ngày học</label>
          <input
            class="app-input"
            name="study_date"
            type="date"
            value="${escapeHTML(schedule?.study_date || "")}"
            required
          >
        </div>

        <div class="app-form-field">
          <label>Hình thức</label>
          <select class="app-select" name="learning_mode">
            <option value="Online" ${schedule?.learning_mode === "Online" ? "selected" : ""}>
              Online
            </option>
            <option value="Offline" ${schedule?.learning_mode === "Offline" ? "selected" : ""}>
              Offline
            </option>
          </select>
        </div>

        <div class="app-form-field">
          <label>Giờ bắt đầu</label>
          <input
            class="app-input"
            name="start_time"
            type="time"
            value="${escapeHTML(schedule?.start_time || "")}"
            required
          >
        </div>

        <div class="app-form-field">
          <label>Giờ kết thúc</label>
          <input
            class="app-input"
            name="end_time"
            type="time"
            value="${escapeHTML(schedule?.end_time || "")}"
            required
          >
        </div>

        <div class="app-form-field full">
          <label>Link học trực tuyến</label>
          <input
            class="app-input"
            name="meeting_url"
            type="url"
            value="${escapeHTML(schedule?.meeting_url || "")}"
            placeholder="https://..."
          >
        </div>

        <div class="app-form-field full">
          <label>Địa điểm</label>
          <input
            class="app-input"
            name="location"
            value="${escapeHTML(schedule?.location || "")}"
          >
        </div>

        <div class="app-form-field full">
          <label>Ghi chú</label>
          <textarea class="app-textarea" name="notes">${escapeHTML(schedule?.notes || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">
            Lưu lịch học
          </button>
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
        let result;

        if (scheduleId) {
          result = await supabaseClient
            .from("class_schedules")
            .update(payload)
            .eq("id", scheduleId);
        } else {
          result = await supabaseClient
            .from("class_schedules")
            .insert(payload);
        }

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


/* =========================================================
   22. STUDENT COURSE PAGE
========================================================= */

function renderStudentCoursesPage() {
  if (!allClasses.length) {
    return `
      <div class="app-panel">
        <div class="app-empty">
          Bạn chưa được xếp vào lớp học nào.<br>
          Vui lòng liên hệ giáo viên để được hỗ trợ.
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

            <p style="color:#b6accd;font-size:12px;line-height:2">
              Khóa học: ${escapeHTML(course?.name || "Chưa phân loại")}<br>
              Trình độ: ${escapeHTML(course?.level || "—")}<br>
              Mô tả: ${escapeHTML(item.description || "—")}
            </p>

            <span class="app-badge approved">Lớp của bạn</span>
          </div>
        `;
      }).join("")}

    </div>
  `;
}


/* =========================================================
   23. STUDENT SCHEDULE PAGE
========================================================= */

function renderStudentSchedulesPage() {
  return `
    <div class="app-panel">
      <h2>Lịch học của tôi</h2>

      ${renderSchedulesTable(allSchedules)}
    </div>
  `;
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

function renderWebsiteManagementPage() {
  if (!isAdmin()) {
    return `
      <div class="app-notice">
        Bạn không có quyền truy cập khu vực này.
      </div>
    `;
  }

  return `
    <div class="app-panel" style="margin-bottom:20px">

      <div style="display:flex;align-items:center;justify-content:space-between;gap:15px;flex-wrap:wrap">

        <div>
          <h2>✧ Quản lý nội dung website</h2>

          <p style="color:#b6accd;font-size:12px;line-height:1.8;margin-top:8px">
            Quản lý hồ sơ giáo viên, nội dung trang chủ,
            thành tựu, khóa học và thông tin liên hệ
            của QUYNH HANZII WORLD.
          </p>
        </div>

        <button
          class="app-btn"
          type="button"
          onclick="refreshWebsiteContent()"
        >
          ↻ Làm mới
        </button>

      </div>

      <div class="app-notice" style="margin-top:18px">
        Nội dung bản nháp chưa được công khai.
        Hãy kiểm tra thông tin trước khi bật trạng thái công khai.
      </div>

    </div>

    <div class="app-content-grid">

      ${Object.keys(WEBSITE_SECTION_LABELS).map(sectionKey => {

        const item = allWebsiteContent.find(
          content => content.section_key === sectionKey
        );

        return `
          <div class="app-panel">

            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">

              <div>
                <h2>${escapeHTML(WEBSITE_SECTION_LABELS[sectionKey])}</h2>

                <p style="font-size:11px;color:#b6accd;margin-top:6px">
                  ${escapeHTML(sectionKey)}
                </p>
              </div>

              ${
                item?.is_published
                  ? `<span class="app-badge approved">Đang công khai</span>`
                  : `<span class="app-badge pending">Bản nháp</span>`
              }

            </div>

            <div style="margin-top:16px">

              <p style="font-size:12px;color:#d9d1eb;line-height:1.9">

                <strong>Tiêu đề:</strong>
                ${escapeHTML(item?.title || "Chưa nhập")}<br>

                <strong>Tiêu đề phụ:</strong>
                ${escapeHTML(item?.subtitle || "Chưa nhập")}<br>

                <strong>Nội dung:</strong>
                ${escapeHTML(item?.content || "Chưa nhập")}

              </p>

              ${
                item?.image_url && safeUrl(item.image_url)
                  ? `
                    <div style="margin-top:12px">
                      <img
                        src="${escapeHTML(item.image_url)}"
                        alt=""
                        loading="lazy"
                        style="width:100%;max-height:150px;object-fit:cover;border-radius:12px"
                      >
                    </div>
                  `
                  : ""
              }

            </div>

            <div class="app-actions" style="margin-top:18px">

              <button
                class="app-btn primary"
                type="button"
                onclick="editWebsiteContent('${sectionKey}')"
              >
                ✎ Chỉnh sửa
              </button>

              ${
                item
                  ? `
                    <button
                      class="app-btn ${item.is_published ? "danger" : "success"}"
                      type="button"
                      onclick="toggleWebsitePublish('${sectionKey}')"
                    >
                      ${item.is_published ? "Ẩn nội dung" : "Công khai"}
                    </button>
                  `
                  : ""
              }

            </div>

          </div>
        `;

      }).join("")}

    </div>
  `;
}

async function refreshWebsiteContent() {
  if (!isAdmin()) {
    alert("Bạn không có quyền thực hiện thao tác này.");
    return;
  }

  try {
    await loadWebsiteContent();
    await renderDashboardPage("website");
  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   WEBSITE CONTENT HELPERS
========================================================= */

function websiteArrayToText(value) {
  if (!Array.isArray(value)) return "";

  return value.map(item => {
    if (typeof item === "string") return item;

    if (item && typeof item === "object") {
      return item.url || item.title || "";
    }

    return "";
  }).filter(Boolean).join("\n");
}

function websiteTextToArray(value) {
  return String(value || "")
    .split("\n")
    .map(item => item.trim())
    .filter(Boolean);
}

function websiteGalleryToText(value) {
  if (!Array.isArray(value)) return "";

  return value.map(item => {
    if (typeof item === "string") return item;
    return item?.url || "";
  }).filter(Boolean).join("\n");
}

function websiteParseGallery(value) {
  return websiteTextToArray(value).map(url => ({
    url,
    alt: "Ảnh hồ sơ giáo viên"
  }));
}

function websiteValidateUrls(urls, fieldName) {
  for (const url of urls) {
    if (url && !safeUrl(url)) {
      alert(`${fieldName} chứa đường dẫn không hợp lệ: ${url}`);
      return false;
    }
  }

  return true;
}


/* =========================================================
   WEBSITE CONTENT EDITOR
========================================================= */

function editWebsiteContent(sectionKey) {
  if (!isAdmin()) {
    alert("Chỉ Admin mới được chỉnh sửa nội dung website.");
    return;
  }

  if (!Object.prototype.hasOwnProperty.call(
    WEBSITE_SECTION_LABELS,
    sectionKey
  )) {
    alert("Không tìm thấy khu vực nội dung.");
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

  if (sectionKey === "teacher_profile") {
    editTeacherProfileContent(item, extraData);
    return;
  }

  editGeneralWebsiteContent(item, extraData);
}


/* =========================================================
   TEACHER PROFILE EDITOR
========================================================= */

function editTeacherProfileContent(item, extraData) {
  showAppModal(
    "Chỉnh sửa hồ sơ giáo viên",
    `
      <form id="websiteContentForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Họ và tên giáo viên</label>

          <input
            class="app-input"
            name="title"
            value="${escapeHTML(item.title || "")}"
            placeholder="Ví dụ: Đỗ Thị Thúy Quỳnh"
            required
          >
        </div>

        <div class="app-form-field full">
          <label>Tên tiếng Trung</label>

          <input
            class="app-input"
            name="subtitle"
            value="${escapeHTML(item.subtitle || "")}"
            placeholder="输入中文姓名"
          >
        </div>

        <div class="app-form-field full">
          <label>Giới thiệu bản thân</label>

          <textarea
            class="app-textarea"
            name="content"
            rows="5"
            placeholder="Nhập phần giới thiệu giáo viên..."
          >${escapeHTML(item.content || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <label>Ảnh đại diện giáo viên (URL)</label>

          <input
            class="app-input"
            name="avatar_url"
            type="url"
            value="${escapeHTML(extraData.avatar_url || "")}"
            placeholder="https://..."
          >
        </div>

        <div class="app-form-field full">
          <label>Ảnh hồ sơ dự phòng (URL)</label>

          <input
            class="app-input"
            name="image_url"
            type="url"
            value="${escapeHTML(item.image_url || "")}"
            placeholder="https://..."
          >
        </div>

        <div class="app-form-field full">
          <label>Chuyên môn giảng dạy</label>

          <input
            class="app-input"
            name="specialization"
            value="${escapeHTML(extraData.specialization || "")}"
            placeholder="Ví dụ: Tiếng Trung HSK 1–6"
          >
        </div>

        <div class="app-form-field full">
          <label>Trình độ học vấn / Bằng cấp</label>

          <input
            class="app-input"
            name="degree"
            value="${escapeHTML(extraData.degree || "")}"
            placeholder="Nhập trình độ học vấn"
          >
        </div>

        <div class="app-form-field full">
          <label>Quá trình học tập</label>

          <textarea
            class="app-textarea"
            name="education"
            rows="4"
            placeholder="Mỗi dòng là một nội dung riêng..."
          >${escapeHTML(websiteArrayToText(extraData.education))}</textarea>

          <small style="color:#b6accd">
            Mỗi dòng là một giai đoạn học tập.
          </small>
        </div>

        <div class="app-form-field full">
          <label>Chứng chỉ</label>

          <textarea
            class="app-textarea"
            name="certificates"
            rows="4"
            placeholder="Mỗi dòng là một chứng chỉ..."
          >${escapeHTML(websiteArrayToText(extraData.certificates))}</textarea>
        </div>

        <div class="app-form-field full">
          <label>Kinh nghiệm giảng dạy</label>

          <textarea
            class="app-textarea"
            name="experience"
            rows="4"
            placeholder="Mỗi dòng là một kinh nghiệm..."
          >${escapeHTML(websiteArrayToText(extraData.experience))}</textarea>
        </div>

        <div class="app-form-field full">
          <label>Thành tích và giải thưởng</label>

          <textarea
            class="app-textarea"
            name="achievements"
            rows="4"
            placeholder="Mỗi dòng là một thành tích..."
          >${escapeHTML(websiteArrayToText(extraData.achievements))}</textarea>
        </div>

        <div class="app-form-field full">
          <label>Thư viện ảnh (URL)</label>

          <textarea
            class="app-textarea"
            name="gallery"
            rows="5"
            placeholder="Mỗi dòng nhập một đường dẫn ảnh HTTPS..."
          >${escapeHTML(websiteGalleryToText(extraData.gallery))}</textarea>

          <small style="color:#b6accd">
            Mỗi dòng tương ứng với một ảnh.
            Hiện tại sử dụng đường dẫn ảnh trực tuyến.
          </small>
        </div>

        <div class="app-form-field full">
          <label style="display:flex;align-items:center;gap:10px">
            <input
              type="checkbox"
              name="is_published"
              ${item.is_published ? "checked" : ""}
            >
            Công khai hồ sơ giáo viên
          </label>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">
            Lưu hồ sơ giáo viên
          </button>
        </div>

      </form>
    `,
    async () => {
      await saveWebsiteContent("teacher_profile");
    }
  );
}


/* =========================================================
   GENERAL WEBSITE CONTENT EDITOR
========================================================= */

function editGeneralWebsiteContent(item, extraData) {
  const sectionKey = item.section_key;

  showAppModal(
    "Chỉnh sửa: " + WEBSITE_SECTION_LABELS[sectionKey],
    `
      <form id="websiteContentForm" class="app-form-grid">

        <div class="app-form-field full">
          <label>Tiêu đề</label>

          <input
            class="app-input"
            name="title"
            value="${escapeHTML(item.title || "")}"
            placeholder="Nhập tiêu đề"
          >
        </div>

        <div class="app-form-field full">
          <label>Tiêu đề phụ</label>

          <input
            class="app-input"
            name="subtitle"
            value="${escapeHTML(item.subtitle || "")}"
            placeholder="Nhập tiêu đề phụ"
          >
        </div>

        <div class="app-form-field full">
          <label>Nội dung giới thiệu</label>

          <textarea
            class="app-textarea"
            name="content"
            rows="5"
            placeholder="Nhập nội dung..."
          >${escapeHTML(item.content || "")}</textarea>
        </div>

        <div class="app-form-field full">
          <label>Đường dẫn hình ảnh (URL HTTPS)</label>

          <input
            class="app-input"
            name="image_url"
            type="url"
            value="${escapeHTML(item.image_url || "")}"
            placeholder="https://..."
          >
        </div>

        <div class="app-form-field">
          <label>Chữ trên nút</label>

          <input
            class="app-input"
            name="button_text"
            value="${escapeHTML(item.button_text || "")}"
            placeholder="Ví dụ: Tìm hiểu thêm"
          >
        </div>

        <div class="app-form-field">
          <label>Đường dẫn của nút</label>

          <input
            class="app-input"
            name="button_url"
            type="url"
            value="${escapeHTML(item.button_url || "")}"
            placeholder="https://..."
          >
        </div>

        <div class="app-form-field full">
          <label>Dữ liệu bổ sung (JSON)</label>

          <textarea
            class="app-textarea"
            name="extra_data"
            rows="8"
            spellcheck="false"
          >${escapeHTML(JSON.stringify(extraData, null, 2))}</textarea>

          <small style="color:#b6accd">
            Nếu không cần chỉnh sửa dữ liệu nâng cao,
            hãy giữ nguyên nội dung JSON hiện tại.
          </small>
        </div>

        <div class="app-form-field full">
          <label style="display:flex;align-items:center;gap:10px">
            <input
              type="checkbox"
              name="is_published"
              ${item.is_published ? "checked" : ""}
            >
            Công khai nội dung
          </label>
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">
            Lưu nội dung
          </button>
        </div>

      </form>
    `,
    async () => {
      await saveWebsiteContent(sectionKey);
    }
  );
}


/* =========================================================
   SAVE WEBSITE CONTENT
========================================================= */

async function saveWebsiteContent(sectionKey) {
  if (!isAdmin()) {
    alert("Chỉ Admin mới được lưu nội dung website.");
    return;
  }

  const form = $("websiteContentForm");

  if (!form || !form.reportValidity()) return;

  const values = Object.fromEntries(
    new FormData(form).entries()
  );

  const existingItem = allWebsiteContent.find(
    item => item.section_key === sectionKey
  );

  if (!existingItem) {
    alert("Không tìm thấy dữ liệu cần cập nhật.");
    return;
  }

  let extraData = {
    ...(existingItem.extra_data || {})
  };

  if (sectionKey === "teacher_profile") {

    const avatarUrl = String(values.avatar_url || "").trim();
    const imageUrl = String(values.image_url || "").trim();

    const gallery = websiteTextToArray(values.gallery);

    const urlsToCheck = [
      avatarUrl,
      imageUrl,
      ...gallery
    ].filter(Boolean);

    if (!websiteValidateUrls(urlsToCheck, "Ảnh hồ sơ")) {
      return;
    }

    extraData = {
      ...extraData,

      avatar_url: avatarUrl,

      specialization: String(
        values.specialization || ""
      ).trim(),

      degree: String(
        values.degree || ""
      ).trim(),

      education: websiteArrayToText(
        websiteTextToArray(values.education)
      ).split("\n").filter(Boolean),

      certificates: websiteTextToArray(
        values.certificates
      ),

      experience: websiteTextToArray(
        values.experience
      ),

      achievements: websiteTextToArray(
        values.achievements
      ),

      gallery: websiteParseGallery(
        values.gallery
      )
    };

  } else {

    try {
      extraData = JSON.parse(values.extra_data || "{}");

      if (
        extraData === null ||
        Array.isArray(extraData) ||
        typeof extraData !== "object"
      ) {
        throw new Error(
          "Dữ liệu bổ sung phải là một JSON object."
        );
      }

    } catch (error) {
      alert("Dữ liệu JSON không hợp lệ: " + error.message);
      return;
    }
  }

  const imageUrl = String(values.image_url || "").trim();
  const buttonUrl = String(values.button_url || "").trim();

  if (imageUrl && !safeUrl(imageUrl)) {
    alert("Đường dẫn hình ảnh phải là URL HTTP hoặc HTTPS hợp lệ.");
    return;
  }

  if (buttonUrl && !safeUrl(buttonUrl)) {
    alert("Đường dẫn nút phải là URL HTTP hoặc HTTPS hợp lệ.");
    return;
  }

  const payload = {
    title: String(values.title || "").trim(),
    subtitle: String(values.subtitle || "").trim(),
    content: String(values.content || "").trim(),
    image_url: imageUrl || null,
    button_text: String(values.button_text || "").trim(),
    button_url: buttonUrl || null,
    extra_data: extraData,
    is_published: form.elements.is_published.checked,
    updated_at: new Date().toISOString()
  };

  try {
    const { error } = await supabaseClient
      .from("website_content")
      .update(payload)
      .eq("section_key", sectionKey);

    if (error) throw error;

    closeAppModal();

    await loadWebsiteContent();
    await renderDashboardPage("website");

    alert("Đã lưu nội dung website thành công.");

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   PUBLISH / HIDE WEBSITE CONTENT
========================================================= */

async function toggleWebsitePublish(sectionKey) {
  if (!isAdmin()) {
    alert("Chỉ Admin mới được thay đổi trạng thái công khai.");
    return;
  }

  const item = allWebsiteContent.find(
    content => content.section_key === sectionKey
  );

  if (!item) {
    alert("Không tìm thấy nội dung.");
    return;
  }

  const nextStatus = !item.is_published;
  const action = nextStatus ? "công khai" : "ẩn";

  if (!confirm(`Bạn có chắc chắn muốn ${action} mục nội dung này?`)) {
    return;
  }

  try {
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
   25. MODULES NOT YET CONNECTED
========================================================= */

function renderComingSoon(name) {
  return `
    <div class="app-panel">

      <div class="app-empty" style="padding:55px 15px">

        <div style="font-size:38px;margin-bottom:15px">✧</div>

        <h2 style="margin-bottom:10px">
          ${escapeHTML(name)}
        </h2>

        <p>
          Khu vực này sẽ được hoàn thiện ở giai đoạn tiếp theo.
        </p>

      </div>

    </div>
  `;
}


/* =========================================================
   26. ACCOUNT SETTINGS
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
            value="${
              isAdmin()
                ? "Quản trị viên"
                : isTeacher()
                  ? "Giáo viên"
                  : "Học viên"
            }"
            disabled
          >
        </div>

        <div class="app-form-field full">
          <button class="app-btn primary" type="submit">
            Cập nhật thông tin
          </button>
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
   27. APP MODAL
========================================================= */

function showAppModal(title, content, callback = null) {
  closeAppModal();

  appModalCallback = callback;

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
  const modal = $("appModal");

  if (modal) modal.remove();

  appModalCallback = null;
}


/* =========================================================
   28. LOGOUT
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
    studentClassIds = [];

    closeAppModal();
    restorePublicPage();

  } catch (error) {
    alert(friendlyError(error));
  }
}


/* =========================================================
   29. MOBILE NAVIGATION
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
   30. GLOBAL EVENT LISTENERS
========================================================= */

function setupGlobalEvents() {
  const modal = $("loginModal");

  if (modal) {
    modal.addEventListener("click", event => {
      if (event.target === modal) {
        closeAuthModal();
      }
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
   31. FOOTER YEAR
========================================================= */

function updateFooterYear() {
  setText("currentYear", new Date().getFullYear());
}


/* =========================================================
   32. SUPABASE AUTH STATE
========================================================= */

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    currentUser = null;
    currentProfile = null;
  }
});


/* =========================================================
   33. EXPORT FUNCTIONS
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

window.refreshWebsiteContent = refreshWebsiteContent;
window.editWebsiteContent = editWebsiteContent;
window.toggleWebsitePublish = toggleWebsitePublish;

window.showAppModal = showAppModal;
window.closeAppModal = closeAppModal;


/* =========================================================
   34. INITIALIZATION
========================================================= */

document.addEventListener("DOMContentLoaded", async () => {
  updateFooterYear();

  setupMobileMenu();
  setupGlobalEvents();

  await checkExistingSession();

  console.log("QUYNH HANZII WORLD initialized.");
});




