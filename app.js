/* =========================================================
   QUYNH HANZII WORLD
   APP.JS - AUTHENTICATION + STUDENT & TEACHER DASHBOARD
========================================================= */


/* =========================================================
   1. SUPABASE CONFIGURATION
========================================================= */

const SUPABASE_URL = "https://auhbjqdvfmyjllqqnmbf.supabase.co";
const SUPABASE_KEY = "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);


/* =========================================================
   2. GLOBAL VARIABLES
========================================================= */

let currentProfile = null;

let allStudents = [];
let allCourses = [];
let allClasses = [];
let allSchedules = [];

let currentStudentFilter = "pending";
let activeDashboardPage = "overview";


/* =========================================================
   3. BASIC HELPERS
========================================================= */

const $ = id => document.getElementById(id);

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value ?? "";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(message, type = "info") {
  let box = $("appMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "appMessage";
    box.style.cssText = `
      position:fixed;
      top:20px;
      right:20px;
      z-index:99999;
      max-width:360px;
      padding:14px 20px;
      border-radius:12px;
      color:white;
      font-size:14px;
      box-shadow:0 8px 25px #0003;
    `;
    document.body.appendChild(box);
  }

  const colors = {
    success: "#198754",
    error: "#dc3545",
    warning: "#d18b18",
    info: "#6650a4"
  };

  box.style.background = colors[type] || colors.info;
  box.textContent = message;
  box.style.display = "block";

  clearTimeout(box.hideTimer);
  box.hideTimer = setTimeout(() => {
    box.style.display = "none";
  }, 4000);
}

function showLoading(button, loading, originalText = "Xác nhận") {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "Đang xử lý..." : originalText;
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("vi-VN");
}

function friendlyError(error) {
  if (!error) return "Đã xảy ra lỗi.";

  const message = error.message || String(error);

  if (message.includes("Invalid login credentials")) {
    return "Email hoặc mật khẩu không chính xác.";
  }

  if (message.includes("User already registered")) {
    return "Email này đã được đăng ký.";
  }

  if (message.includes("Failed to fetch")) {
    return "Không thể kết nối máy chủ. Vui lòng kiểm tra mạng.";
  }

  return message;
}

function isConfigured() {
  return Boolean(
    SUPABASE_URL &&
    SUPABASE_KEY &&
    window.supabase
  );
}


/* =========================================================
   4. AUTHENTICATION - REGISTER STUDENT
========================================================= */

async function registerStudent(event) {
  if (event) event.preventDefault();

  const fullName =
    $("registerName")?.value.trim() ||
    $("studentRegisterName")?.value.trim();

  const email =
    $("registerEmail")?.value.trim() ||
    $("studentRegisterEmail")?.value.trim();

  const password =
    $("registerPassword")?.value ||
    $("studentRegisterPassword")?.value;

  if (!fullName || !email || !password) {
    showMessage("Vui lòng nhập đầy đủ thông tin.", "warning");
    return;
  }

  if (password.length < 6) {
    showMessage("Mật khẩu phải có ít nhất 6 ký tự.", "warning");
    return;
  }

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName
        }
      }
    });

    if (error) throw error;

    if (data.user) {
      const { error: profileError } = await supabaseClient
        .from("profiles")
        .upsert({
          id: data.user.id,
          full_name: fullName,
          email,
          role: "student",
          approval_status: "pending"
        });

      if (profileError) {
        console.error("Profile creation:", profileError);
      }
    }

    showMessage(
      "Đăng ký thành công! Tài khoản đang chờ giáo viên phê duyệt.",
      "success"
    );

    closeAuthModal();

  } catch (error) {
    console.error(error);
    showMessage(friendlyError(error), "error");
  }
}


/* =========================================================
   5. AUTHENTICATION - STUDENT LOGIN
========================================================= */

async function studentLogin(event) {
  if (event) event.preventDefault();

  const email =
    $("loginEmail")?.value.trim() ||
    $("studentLoginEmail")?.value.trim();

  const password =
    $("loginPassword")?.value ||
    $("studentLoginPassword")?.value;

  if (!email || !password) {
    showMessage("Vui lòng nhập email và mật khẩu.", "warning");
    return;
  }

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await loadUserProfile(data.user.id);

  } catch (error) {
    console.error(error);
    showMessage(friendlyError(error), "error");
  }
}


/* =========================================================
   6. AUTHENTICATION - TEACHER LOGIN
========================================================= */

async function teacherLogin(event) {
  if (event) event.preventDefault();

  const email =
    $("teacherEmail")?.value.trim() ||
    $("teacherLoginEmail")?.value.trim();

  const password =
    $("teacherPassword")?.value ||
    $("teacherLoginPassword")?.value;

  if (!email || !password) {
    showMessage("Vui lòng nhập email và mật khẩu.", "warning");
    return;
  }

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await loadUserProfile(data.user.id);

    if (
      !currentProfile ||
      !["teacher", "admin"].includes(currentProfile.role)
    ) {
      await supabaseClient.auth.signOut();
      currentProfile = null;

      showMessage(
        "Tài khoản này không có quyền truy cập khu vực giáo viên.",
        "error"
      );
    }

  } catch (error) {
    console.error(error);
    showMessage(friendlyError(error), "error");
  }
}


/* =========================================================
   7. LOAD USER PROFILE
========================================================= */

async function loadUserProfile(userId) {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    console.error(error);
    showMessage("Không thể tải thông tin tài khoản.", "error");
    return;
  }

  currentProfile = data;

  if (data.role === "student") {
    if (data.approval_status !== "approved") {
      await supabaseClient.auth.signOut();

      if (data.approval_status === "rejected") {
        showMessage("Tài khoản của bạn chưa được phê duyệt.", "error");
      } else {
        showMessage(
          "Tài khoản đang chờ giáo viên phê duyệt.",
          "warning"
        );
      }

      currentProfile = null;
      return;
    }

    openStudentDashboard(data);
    return;
  }

  if (["teacher", "admin"].includes(data.role)) {
    openTeacherDashboard(data);
    return;
  }

  await supabaseClient.auth.signOut();
  currentProfile = null;

  showMessage("Tài khoản không có quyền truy cập.", "error");
}


/* =========================================================
   8. RESTORE EXISTING SESSION
========================================================= */

async function checkExistingSession() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    const session = data.session;

    if (session?.user) {
      await loadUserProfile(session.user.id);
    }

  } catch (error) {
    console.error("Session error:", error);
  }
}


/* =========================================================
   9. AUTH MODAL
========================================================= */

function openAuthModal(type = "login") {
  const modal = $("authModal");

  if (modal) {
    modal.style.display = "flex";
    modal.classList.add("active");
  }

  if (type === "register") {
    showRegisterForm();
  } else if (type === "teacher") {
    showTeacherLoginForm();
  } else {
    showLoginForm();
  }
}

function closeAuthModal() {
  const modal = $("authModal");

  if (modal) {
    modal.style.display = "none";
    modal.classList.remove("active");
  }
}

function showLoginForm() {
  toggleAuthForms("loginForm");
}

function showRegisterForm() {
  toggleAuthForms("registerForm");
}

function showTeacherLoginForm() {
  toggleAuthForms("teacherLoginForm");
}

function toggleAuthForms(activeId) {
  const ids = [
    "loginForm",
    "registerForm",
    "teacherLoginForm"
  ];

  ids.forEach(id => {
    const element = $(id);
    if (element) {
      element.style.display = id === activeId ? "block" : "none";
    }
  });
}


/* =========================================================
   10. HIDE PUBLIC PAGE / RESTORE PUBLIC PAGE
========================================================= */

function hidePublicPage() {
  ["header", "main", "footer", "pageGlow"].forEach(id => {
    const element = $(id);
    if (element) element.style.display = "none";
  });

  const modal = $("authModal");
  if (modal) modal.style.display = "none";
}

function restorePublicPage() {
  ["header", "main", "footer", "pageGlow"].forEach(id => {
    const element = $(id);
    if (element) element.style.display = "";
  });

  document.querySelectorAll(".app-dashboard").forEach(element => {
    element.remove();
  });
}


/* =========================================================
   11. DASHBOARD STYLES
========================================================= */

function addDashboardStyles() {
  if ($("dashboardStyles")) return;

  const style = document.createElement("style");
  style.id = "dashboardStyles";

  style.textContent = `
    .app-dashboard {
      position:fixed;
      inset:0;
      z-index:10000;
      display:flex;
      background:#100b25;
      color:#fff;
      font-family:Arial,sans-serif;
      overflow:hidden;
    }

    .app-sidebar {
      width:250px;
      min-width:250px;
      background:#191331;
      padding:24px 16px;
      overflow-y:auto;
      border-right:1px solid #ffffff18;
    }

    .app-logo {
      color:#d2b5ff;
      font-size:20px;
      font-weight:bold;
      margin-bottom:30px;
    }

    .app-menu button {
      width:100%;
      display:block;
      text-align:left;
      padding:13px 15px;
      margin:5px 0;
      border:0;
      border-radius:10px;
      color:#e7dcff;
      background:transparent;
      cursor:pointer;
      font-size:14px;
    }

    .app-menu button:hover,
    .app-menu button.active {
      background:#7049b9;
      color:white;
    }

    .app-main {
      flex:1;
      min-width:0;
      overflow-y:auto;
      padding:30px;
    }

    .app-topbar {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:15px;
      margin-bottom:28px;
      flex-wrap:wrap;
    }

    .app-panel {
      background:#211a3b;
      border:1px solid #ffffff16;
      border-radius:16px;
      padding:22px;
      margin-bottom:20px;
    }

    .app-grid {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
      gap:16px;
      margin-bottom:24px;
    }

    .app-stat {
      background:#211a3b;
      padding:22px;
      border-radius:15px;
      border:1px solid #ffffff18;
    }

    .app-stat strong {
      display:block;
      font-size:28px;
      color:#d2b5ff;
      margin-top:10px;
    }

    .app-btn {
      border:0;
      border-radius:9px;
      padding:10px 16px;
      cursor:pointer;
      background:#8e65d9;
      color:white;
      margin:3px;
    }

    .app-btn:hover {
      filter:brightness(1.15);
    }

    .app-btn.danger {
      background:#b94360;
    }

    .app-btn.success {
      background:#268b6b;
    }

    .app-input,
    .app-select,
    .app-textarea {
      width:100%;
      box-sizing:border-box;
      padding:12px;
      margin:7px 0 15px;
      border-radius:8px;
      border:1px solid #594b79;
      background:#151027;
      color:white;
    }

    .app-table-wrap {
      width:100%;
      overflow-x:auto;
    }

    .app-table {
      width:100%;
      border-collapse:collapse;
      min-width:600px;
    }

    .app-table th,
    .app-table td {
      padding:13px;
      text-align:left;
      border-bottom:1px solid #ffffff18;
    }

    .app-table th {
      color:#d2b5ff;
    }

    .app-empty {
      padding:25px;
      text-align:center;
      color:#b9aecf;
    }

    .app-modal {
      position:fixed;
      inset:0;
      z-index:10001;
      background:#0009;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:15px;
    }

    .app-modal-content {
      width:100%;
      max-width:520px;
      max-height:90vh;
      overflow-y:auto;
      background:#211a3b;
      border:1px solid #ffffff22;
      border-radius:18px;
      padding:25px;
    }

    @media(max-width:800px) {
      .app-sidebar {
        width:190px;
        min-width:190px;
        padding:15px 9px;
      }

      .app-main {
        padding:18px;
      }
    }

    @media(max-width:560px) {
      .app-dashboard {
        flex-direction:column;
      }

      .app-sidebar {
        width:auto;
        min-width:0;
        max-height:190px;
        padding:12px;
      }

      .app-logo {
        margin-bottom:10px;
      }

      .app-menu {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:3px;
      }

      .app-menu button {
        padding:9px;
        font-size:12px;
      }

      .app-main {
        padding:14px;
      }
    }
  `;

  document.head.appendChild(style);
}


/* =========================================================
   12. CREATE DASHBOARD LAYOUT
========================================================= */

function createDashboard(profile, isTeacher) {
  document.querySelectorAll(".app-dashboard").forEach(el => el.remove());

  addDashboardStyles();
  hidePublicPage();

  const dashboard = document.createElement("div");
  dashboard.className = "app-dashboard";
  dashboard.id = "appDashboard";

  const menuItems = isTeacher
    ? [
        ["overview", "🏠 Tổng quan"],
        ["students", "👩‍🎓 Quản lý học sinh"],
        ["courses", "📚 Khóa học"],
        ["classes", "🏫 Lớp học"],
        ["schedules", "📅 Lịch học"],
        ["assignments", "📝 Bài tập"],
        ["tests", "📋 Bài kiểm tra"],
        ["materials", "📂 Tài liệu"],
        ["submissions", "📥 Bài nộp"],
        ["settings", "⚙️ Cài đặt"]
      ]
    : [
        ["overview", "🏠 Trang chủ"],
        ["courses", "📚 Khóa học"],
        ["classes", "🏫 Lớp học"],
        ["schedules", "📅 Lịch học"],
        ["assignments", "📝 Bài tập"],
        ["tests", "📋 Bài kiểm tra"],
        ["materials", "📂 Tài liệu"],
        ["settings", "⚙️ Tài khoản"]
      ];

  dashboard.innerHTML = `
    <aside class="app-sidebar">
      <div class="app-logo">QUYNH HANZII WORLD</div>

      <div class="app-menu">
        ${menuItems.map(([key, label]) => `
          <button
            type="button"
            data-page="${key}"
            onclick="navigateDashboard('${key}')">
            ${label}
          </button>
        `).join("")}

        <button type="button" onclick="handleLogout()">
          🚪 Đăng xuất
        </button>
      </div>
    </aside>

    <main class="app-main">
      <div class="app-topbar">
        <div>
          <h2 id="dashboardTitle">Tổng quan</h2>
          <div style="color:#b9aecf">
            Xin chào, ${escapeHTML(profile.full_name || "Bạn")}!
          </div>
        </div>

        <div>
          ${isTeacher ? "👩‍🏫 Giáo viên" : "🎓 Học sinh"}
        </div>
      </div>

      <div id="dashboardContent"></div>
    </main>
  `;

  document.body.appendChild(dashboard);
}


/* =========================================================
   13. OPEN TEACHER DASHBOARD
========================================================= */

async function openTeacherDashboard(profile) {
  currentProfile = profile;

  createDashboard(profile, true);

  await Promise.all([
    loadStudents(),
    loadCourses(),
    loadClasses(),
    loadSchedules()
  ]);

  navigateDashboard("overview");
}


/* =========================================================
   14. OPEN STUDENT DASHBOARD
========================================================= */

async function openStudentDashboard(profile) {
  currentProfile = profile;

  createDashboard(profile, false);

  await loadStudentDashboard(profile);

  navigateDashboard("overview");
}

async function loadStudentDashboard(profile) {
  // Dữ liệu học sinh được tải theo từng mục khi mở trang.
  return true;
}


/* =========================================================
   15. NAVIGATION
========================================================= */

function navigateDashboard(page) {
  activeDashboardPage = page;

  document.querySelectorAll(".app-menu button[data-page]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });

  const titles = {
    overview: "Tổng quan",
    students: "Quản lý học sinh",
    courses: "Quản lý khóa học",
    classes: "Quản lý lớp học",
    schedules: "Lịch học",
    assignments: "Bài tập",
    tests: "Bài kiểm tra",
    materials: "Tài liệu học tập",
    submissions: "Bài học sinh đã nộp",
    settings: "Cài đặt tài khoản"
  };

  setText("dashboardTitle", titles[page] || "QUYNH HANZII WORLD");

  const content = $("dashboardContent");
  if (!content) return;

  switch (page) {
    case "overview":
      renderOverview();
      break;

    case "students":
      renderStudents();
      break;

    case "courses":
      renderCourses();
      break;

    case "classes":
      renderClasses();
      break;

    case "schedules":
      renderSchedules();
      break;

    case "assignments":
      renderPlaceholder("Bài tập");
      break;

    case "tests":
      renderPlaceholder("Bài kiểm tra");
      break;

    case "materials":
      renderPlaceholder("Tài liệu học tập");
      break;

    case "submissions":
      renderPlaceholder("Bài học sinh đã nộp");
      break;

    case "settings":
      renderSettings();
      break;

    default:
      renderOverview();
  }
}


/* =========================================================
   16. OVERVIEW
========================================================= */

function renderOverview() {
  const content = $("dashboardContent");
  if (!content) return;

  const isTeacher = ["teacher", "admin"].includes(currentProfile?.role);

  if (!isTeacher) {
    content.innerHTML = `
      <div class="app-panel">
        <h3>🌸 Chào mừng đến với QUYNH HANZII WORLD!</h3>
        <p>Chúc bạn có những giờ học tiếng Trung thật hiệu quả.</p>
      </div>

      <div class="app-panel">
        <h3>📚 Khóa học của tôi</h3>
        <div id="studentCourseList" class="app-empty">
          Chưa có thông tin khóa học.
        </div>
      </div>

      <div class="app-panel">
        <h3>📅 Lịch học sắp tới</h3>
        <div id="studentScheduleList" class="app-empty">
          Chưa có lịch học.
        </div>
      </div>
    `;

    loadStudentCourses();
    loadStudentSchedules();
    return;
  }

  content.innerHTML = `
    <div class="app-grid">
      <div class="app-stat">
        Tổng học sinh
        <strong id="studentTotal">${allStudents.length}</strong>
      </div>

      <div class="app-stat">
        Chờ phê duyệt
        <strong id="studentPending">${allStudents.filter(s => s.approval_status === "pending").length}</strong>
      </div>

      <div class="app-stat">
        Khóa học
        <strong>${allCourses.length}</strong>
      </div>

      <div class="app-stat">
        Lớp học
        <strong>${allClasses.length}</strong>
      </div>
    </div>

    <div class="app-panel">
      <h3>✨ Chào mừng giáo viên!</h3>
      <p>Quản lý học sinh, khóa học, lớp học và lịch học tại đây.</p>
    </div>

    <div class="app-panel">
      <h3>👩‍🎓 Học sinh mới đăng ký</h3>
      <div id="recentStudents"></div>
    </div>
  `;

  renderRecentStudents();
}

function updateStudentCounts() {
  const count = status =>
    allStudents.filter(student => student.approval_status === status).length;

  setText("studentTotal", allStudents.length);
  setText("studentPending", count("pending"));
}

function renderRecentStudents() {
  const target = $("recentStudents");
  if (!target) return;

  const recent = [...allStudents]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5);

  if (!recent.length) {
    target.innerHTML = `<div class="app-empty">Chưa có học sinh đăng ký.</div>`;
    return;
  }

  target.innerHTML = recent.map(student => `
    <div style="padding:12px 0;border-bottom:1px solid #ffffff18">
      <strong>${escapeHTML(student.full_name)}</strong>
      <div style="color:#b9aecf;font-size:13px">
        ${escapeHTML(student.email)}
      </div>
    </div>
  `).join("");
}


/* =========================================================
   17. LOAD STUDENTS
========================================================= */

async function loadStudents() {
  if (!["teacher", "admin"].includes(currentProfile?.role)) return;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("role", "student")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load students:", error);
    return;
  }

  allStudents = data || [];

  updateStudentCounts();

  if (activeDashboardPage === "students") renderStudents();
  if (activeDashboardPage === "overview") renderOverview();
}


/* =========================================================
   18. STUDENT MANAGEMENT
========================================================= */

function renderStudents() {
  const content = $("dashboardContent");
  if (!content) return;

  const filtered = allStudents.filter(student =>
    currentStudentFilter === "all"
      ? true
      : student.approval_status === currentStudentFilter
  );

  content.innerHTML = `
    <div class="app-panel">
      <h3>👩‍🎓 Danh sách học sinh</h3>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:15px 0">
        <button class="app-btn" onclick="filterStudents('pending')">Chờ duyệt</button>
        <button class="app-btn" onclick="filterStudents('approved')">Đã duyệt</button>
        <button class="app-btn" onclick="filterStudents('rejected')">Từ chối</button>
        <button class="app-btn" onclick="filterStudents('all')">Tất cả</button>
      </div>

      <div class="app-table-wrap">
        <table class="app-table">
          <thead>
            <tr>
              <th>Họ tên</th>
              <th>Email</th>
              <th>Trạng thái</th>
              <th>Ngày đăng ký</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            ${filtered.map(student => `
              <tr>
                <td>${escapeHTML(student.full_name)}</td>
                <td>${escapeHTML(student.email)}</td>
                <td>${escapeHTML(student.approval_status)}</td>
                <td>${formatDate(student.created_at)}</td>
                <td>
                  ${student.approval_status !== "approved"
                    ? `<button class="app-btn success" onclick="updateStudentStatus('${student.id}','approved')">Duyệt</button>`
                    : ""}
                  ${student.approval_status !== "rejected"
                    ? `<button class="app-btn danger" onclick="updateStudentStatus('${student.id}','rejected')">Từ chối</button>`
                    : ""}
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      ${filtered.length ? "" : `<div class="app-empty">Không có học sinh trong danh sách này.</div>`}
    </div>
  `;
}

function filterStudents(status) {
  currentStudentFilter = status;
  renderStudents();
}

async function updateStudentStatus(studentId, status) {
  if (!confirm("Bạn có chắc chắn muốn thay đổi trạng thái học sinh?")) {
    return;
  }

  const { error } = await supabaseClient
    .from("profiles")
    .update({ approval_status: status })
    .eq("id", studentId);

  if (error) {
    showMessage(friendlyError(error), "error");
    return;
  }

  showMessage("Đã cập nhật trạng thái học sinh.", "success");

  await loadStudents();
}


/* =========================================================
   19. LOAD COURSES
========================================================= */

async function loadCourses() {
  if (!currentProfile) return;

  const { data, error } = await supabaseClient
    .from("courses")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load courses:", error);
    return;
  }

  allCourses = data || [];

  if (activeDashboardPage === "courses") renderCourses();
}

function renderCourses() {
  const content = $("dashboardContent");
  if (!content) return;

  const isTeacher = ["teacher", "admin"].includes(currentProfile?.role);

  content.innerHTML = `
    <div class="app-panel">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <h3>📚 Danh sách khóa học</h3>

        ${isTeacher
          ? `<button class="app-btn" onclick="openCourseForm()">＋ Thêm khóa học</button>`
          : ""}
      </div>

      <div class="app-grid" style="margin-top:20px">
        ${allCourses.map(course => `
          <div class="app-panel">
            <h3>${escapeHTML(course.name)}</h3>
            <p>${escapeHTML(course.description || "Chưa có mô tả.")}</p>
            <p>Trình độ: ${escapeHTML(course.level || "Chưa xác định")}</p>

            ${isTeacher ? `
              <button class="app-btn" onclick="openCourseForm('${course.id}')">Sửa</button>
              <button class="app-btn danger" onclick="deleteCourse('${course.id}')">Xóa</button>
            ` : ""}
          </div>
        `).join("")}
      </div>

      ${allCourses.length ? "" : `<div class="app-empty">Chưa có khóa học.</div>`}
    </div>
  `;
}


/* =========================================================
   20. COURSE FORM
========================================================= */

function openCourseForm(courseId = null) {
  const course = allCourses.find(item => item.id === courseId);

  showAppModal(`
    <h3>${course ? "Sửa khóa học" : "Thêm khóa học mới"}</h3>

    <form onsubmit="saveCourse(event,'${courseId || ""}')">
      <label>Tên khóa học</label>
      <input class="app-input" id="courseName" required
        value="${escapeHTML(course?.name || "")}">

      <label>Mô tả</label>
      <textarea class="app-textarea" id="courseDescription">${escapeHTML(course?.description || "")}</textarea>

      <label>Trình độ</label>
      <select class="app-select" id="courseLevel">
        ${["HSK1", "HSK2", "HSK3", "HSK4", "HSK5", "HSK6", "Khác"].map(level => `
          <option value="${level}" ${course?.level === level ? "selected" : ""}>${level}</option>
        `).join("")}
      </select>

      <button class="app-btn" type="submit">Lưu khóa học</button>
      <button class="app-btn danger" type="button" onclick="closeAppModal()">Hủy</button>
    </form>
  `);
}

async function saveCourse(event, courseId) {
  event.preventDefault();

  const payload = {
    name: $("courseName").value.trim(),
    description: $("courseDescription").value.trim(),
    level: $("courseLevel").value,
    teacher_id: currentProfile.id,
    status: "active",
    updated_at: new Date().toISOString()
  };

  if (!payload.name) {
    showMessage("Vui lòng nhập tên khóa học.", "warning");
    return;
  }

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

  if (result.error) {
    showMessage(friendlyError(result.error), "error");
    return;
  }

  closeAppModal();
  showMessage("Đã lưu khóa học.", "success");

  await loadCourses();
  renderCourses();
}

async function deleteCourse(courseId) {
  if (!confirm("Bạn có chắc chắn muốn xóa khóa học này?")) return;

  const { error } = await supabaseClient
    .from("courses")
    .delete()
    .eq("id", courseId);

  if (error) {
    showMessage(friendlyError(error), "error");
    return;
  }

  showMessage("Đã xóa khóa học.", "success");

  await loadCourses();
  renderCourses();
}


/* =========================================================
   21. LOAD CLASSES
========================================================= */

async function loadClasses() {
  if (!currentProfile) return;

  const { data, error } = await supabaseClient
    .from("classes")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load classes:", error);
    return;
  }

  allClasses = data || [];

  if (activeDashboardPage === "classes") renderClasses();
}


/* =========================================================
   22. CLASS MANAGEMENT
========================================================= */

function renderClasses() {
  const content = $("dashboardContent");
  if (!content) return;

  const isTeacher = ["teacher", "admin"].includes(currentProfile?.role);

  content.innerHTML = `
    <div class="app-panel">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <h3>🏫 Danh sách lớp học</h3>

        ${isTeacher
          ? `<button class="app-btn" onclick="openClassForm()">＋ Thêm lớp học</button>`
          : ""}
      </div>

      ${allClasses.map(cls => {
        const course = allCourses.find(c => c.id === cls.course_id);

        return `
          <div class="app-panel">
            <h3>${escapeHTML(cls.name)}</h3>
            <p>${escapeHTML(cls.description || "Chưa có mô tả.")}</p>
            <p>Khóa học: ${escapeHTML(course?.name || "Chưa liên kết")}</p>

            <button class="app-btn" onclick="viewClassStudents('${cls.id}')">
              👩‍🎓 Học sinh trong lớp
            </button>

            ${isTeacher ? `
              <button class="app-btn" onclick="openClassForm('${cls.id}')">Sửa lớp</button>
              <button class="app-btn danger" onclick="deleteClass('${cls.id}')">Xóa lớp</button>
            ` : ""}
          </div>
        `;
      }).join("")}

      ${allClasses.length ? "" : `<div class="app-empty">Chưa có lớp học.</div>`}
    </div>
  `;
}

function openClassForm(classId = null) {
  const cls = allClasses.find(item => item.id === classId);

  showAppModal(`
    <h3>${cls ? "Sửa lớp học" : "Tạo lớp học mới"}</h3>

    <form onsubmit="saveClass(event,'${classId || ""}')">
      <label>Tên lớp</label>
      <input class="app-input" id="className" required
        value="${escapeHTML(cls?.name || "")}">

      <label>Mô tả</label>
      <textarea class="app-textarea" id="classDescription">${escapeHTML(cls?.description || "")}</textarea>

      <label>Khóa học</label>
      <select class="app-select" id="classCourse">
        <option value="">-- Chọn khóa học --</option>
        ${allCourses.map(course => `
          <option value="${course.id}" ${cls?.course_id === course.id ? "selected" : ""}>
            ${escapeHTML(course.name)}
          </option>
        `).join("")}
      </select>

      <button class="app-btn" type="submit">Lưu lớp học</button>
      <button class="app-btn danger" type="button" onclick="closeAppModal()">Hủy</button>
    </form>
  `);
}

async function saveClass(event, classId) {
  event.preventDefault();

  const payload = {
    name: $("className").value.trim(),
    description: $("classDescription").value.trim(),
    course_id: $("classCourse").value || null,
    teacher_id: currentProfile.id,
    status: "active"
  };

  if (!payload.name) {
    showMessage("Vui lòng nhập tên lớp.", "warning");
    return;
  }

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

  if (result.error) {
    showMessage(friendlyError(result.error), "error");
    return;
  }

  closeAppModal();
  showMessage("Đã lưu lớp học.", "success");

  await loadClasses();
  renderClasses();
}

async function deleteClass(classId) {
  if (!confirm("Bạn có chắc chắn muốn xóa lớp học này?")) return;

  const { error } = await supabaseClient
    .from("classes")
    .delete()
    .eq("id", classId);

  if (error) {
    showMessage(friendlyError(error), "error");
    return;
  }

  showMessage("Đã xóa lớp học.", "success");

  await loadClasses();
  renderClasses();
}


/* =========================================================
   23. CLASS STUDENTS
========================================================= */

async function viewClassStudents(classId) {
  const cls = allClasses.find(item => item.id === classId);

  const { data: members, error } = await supabaseClient
    .from("class_students")
    .select("id, student_id, joined_at")
    .eq("class_id", classId);

  if (error) {
    showMessage(friendlyError(error), "error");
    return;
  }

  const studentIds = (members || []).map(item => item.student_id);

  const students = allStudents.filter(student =>
    studentIds.includes(student.id)
  );

  showAppModal(`
    <h3>👩‍🎓 Học sinh - ${escapeHTML(cls?.name || "")}</h3>

    <button class="app-btn" onclick="openAddStudentToClass('${classId}')">
      ＋ Thêm học sinh
    </button>

    <div class="app-table-wrap">
      <table class="app-table">
        <thead>
          <tr>
            <th>Họ tên</th>
            <th>Email</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          ${students.map(student => `
            <tr>
              <td>${escapeHTML(student.full_name)}</td>
              <td>${escapeHTML(student.email)}</td>
              <td>
                <button class="app-btn danger"
                  onclick="removeStudentFromClass('${classId}','${student.id}')">
                  Xóa khỏi lớp
                </button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    ${students.length ? "" : `<div class="app-empty">Lớp chưa có học sinh.</div>`}
  `);
}

function openAddStudentToClass(classId) {
  const approvedStudents = allStudents.filter(student =>
    student.approval_status === "approved"
  );

  showAppModal(`
    <h3>＋ Thêm học sinh vào lớp</h3>

    <form onsubmit="addStudentToClass(event,'${classId}')">
      <label>Chọn học sinh</label>

      <select class="app-select" id="addStudentSelect" required>
        <option value="">-- Chọn học sinh --</option>

        ${approvedStudents.map(student => `
          <option value="${student.id}">
            ${escapeHTML(student.full_name)} - ${escapeHTML(student.email)}
          </option>
        `).join("")}
      </select>

      <button class="app-btn" type="submit">Thêm vào lớp</button>
      <button class="app-btn danger" type="button" onclick="closeAppModal()">Hủy</button>
    </form>
  `);
}

async function addStudentToClass(event, classId) {
  event.preventDefault();

  const studentId = $("addStudentSelect").value;

  if (!studentId) {
    showMessage("Vui lòng chọn học sinh.", "warning");
    return;
  }

  const { error } = await supabaseClient
    .from("class_students")
    .insert({
      class_id: classId,
      student_id: studentId
    });

  if (error) {
    showMessage(friendlyError(error), "error");
    return;
  }

  showMessage("Đã thêm học sinh vào lớp.", "success");

  await viewClassStudents(classId);
}

async function removeStudentFromClass(classId, studentId) {
  if (!confirm("Bạn muốn xóa học sinh này khỏi lớp?")) return;

  const { error } = await supabaseClient
    .from("class_students")
    .delete()
    .eq("class_id", classId)
    .eq("student_id", studentId);

  if (error) {
    showMessage(friendlyError(error), "error");
    return;
  }

  showMessage("Đã xóa học sinh khỏi lớp.", "success");

  await viewClassStudents(classId);
}


/* =========================================================
   24. LOAD SCHEDULES
========================================================= */

async function loadSchedules() {
  if (!currentProfile) return;

  const { data, error } = await supabaseClient
    .from("class_schedules")
    .select("*")
    .order("study_date", { ascending: true });

  if (error) {
    console.error("Load schedules:", error);
    return;
  }

  allSchedules = data || [];

  if (activeDashboardPage === "schedules") renderSchedules();
}


/* =========================================================
   25. SCHEDULE MANAGEMENT
========================================================= */

function renderSchedules() {
  const content = $("dashboardContent");
  if (!content) return;

  const isTeacher = ["teacher", "admin"].includes(currentProfile?.role);

  content.innerHTML = `
    <div class="app-panel">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <h3>📅 Lịch học</h3>

        ${isTeacher
          ? `<button class="app-btn" onclick="openScheduleForm()">＋ Thêm lịch học</button>`
          : ""}
      </div>

      ${allSchedules.map(schedule => {
        const cls = allClasses.find(c => c.id === schedule.class_id);

        return `
          <div class="app-panel">
            <h3>${escapeHTML(schedule.title || cls?.name || "Lịch học")}</h3>
            <p>Ngày học: ${formatDate(schedule.study_date)}</p>
            <p>Thời gian: ${escapeHTML(schedule.start_time || "")} - ${escapeHTML(schedule.end_time || "")}</p>
            <p>Hình thức: ${escapeHTML(schedule.learning_mode || "Chưa xác định")}</p>

            ${schedule.meeting_url ? `
              <a href="${escapeHTML(schedule.meeting_url)}" target="_blank" rel="noopener noreferrer">
                Tham gia buổi học
              </a>
            ` : ""}

            ${isTeacher ? `
              <button class="app-btn" onclick="openScheduleForm('${schedule.id}')">Sửa</button>
              <button class="app-btn danger" onclick="deleteSchedule('${schedule.id}')">Xóa</button>
            ` : ""}
          </div>
        `;
      }).join("")}

      ${allSchedules.length ? "" : `<div class="app-empty">Chưa có lịch học.</div>`}
    </div>
  `;
}

function openScheduleForm(scheduleId = null) {
  const schedule = allSchedules.find(item => item.id === scheduleId);

  showAppModal(`
    <h3>${schedule ? "Sửa lịch học" : "Thêm lịch học"}</h3>

    <form onsubmit="saveSchedule(event,'${scheduleId || ""}')">
      <label>Lớp học</label>
      <select class="app-select" id="scheduleClass" required>
        <option value="">-- Chọn lớp --</option>
        ${allClasses.map(cls => `
          <option value="${cls.id}" ${schedule?.class_id === cls.id ? "selected" : ""}>
            ${escapeHTML(cls.name)}
          </option>
        `).join("")}
      </select>

      <label>Tiêu đề lịch học</label>
      <input class="app-input" id="scheduleTitle"
        value="${escapeHTML(schedule?.title || "")}">

      <label>Ngày học</label>
      <input class="app-input" type="date" id="scheduleDate"
        value="${escapeHTML(schedule?.study_date || "")}" required>

      <label>Giờ bắt đầu</label>
      <input class="app-input" type="time" id="scheduleStart"
        value="${escapeHTML(schedule?.start_time || "")}" required>

      <label>Giờ kết thúc</label>
      <input class="app-input" type="time" id="scheduleEnd"
        value="${escapeHTML(schedule?.end_time || "")}" required>

      <label>Hình thức học</label>
      <select class="app-select" id="scheduleMode">
        <option value="Online" ${schedule?.learning_mode === "Online" ? "selected" : ""}>Online</option>
        <option value="Offline" ${schedule?.learning_mode === "Offline" ? "selected" : ""}>Offline</option>
      </select>

      <label>Link phòng học</label>
      <input class="app-input" id="scheduleMeeting"
        value="${escapeHTML(schedule?.meeting_url || "")}">

      <label>Địa điểm</label>
      <input class="app-input" id="scheduleLocation"
        value="${escapeHTML(schedule?.location || "")}">

      <label>Ghi chú</label>
      <textarea class="app-textarea" id="scheduleNotes">${escapeHTML(schedule?.notes || "")}</textarea>

      <button class="app-btn" type="submit">Lưu lịch học</button>
      <button class="app-btn danger" type="button" onclick="closeAppModal()">Hủy</button>
    </form>
  `);
}

async function saveSchedule(event, scheduleId) {
  event.preventDefault();

  const payload = {
    class_id: $("scheduleClass").value,
    teacher_id: currentProfile.id,
    title: $("scheduleTitle").value.trim(),
    study_date: $("scheduleDate").value,
    start_time: $("scheduleStart").value,
    end_time: $("scheduleEnd").value,
    learning_mode: $("scheduleMode").value,
    meeting_url: $("scheduleMeeting").value.trim(),
    location: $("scheduleLocation").value.trim(),
    notes: $("scheduleNotes").value.trim()
  };

  if (!payload.class_id || !payload.study_date) {
    showMessage("Vui lòng nhập đầy đủ thông tin bắt buộc.", "warning");
    return;
  }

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

  if (result.error) {
    showMessage(friendlyError(result.error), "error");
    return;
  }

  closeAppModal();
  showMessage("Đã lưu lịch học.", "success");

  await loadSchedules();
  renderSchedules();
}

async function deleteSchedule(scheduleId) {
  if (!confirm("Bạn có chắc chắn muốn xóa lịch học này?")) return;

  const { error } = await supabaseClient
    .from("class_schedules")
    .delete()
    .eq("id", scheduleId);

  if (error) {
    showMessage(friendlyError(error), "error");
    return;
  }

  showMessage("Đã xóa lịch học.", "success");

  await loadSchedules();
  renderSchedules();
}


/* =========================================================
   26. STUDENT VIEW - COURSES
========================================================= */

async function loadStudentCourses() {
  const target = $("studentCourseList");
  if (!target || !currentProfile) return;

  const { data: memberships, error } = await supabaseClient
    .from("class_students")
    .select("class_id")
    .eq("student_id", currentProfile.id);

  if (error) {
    target.textContent = friendlyError(error);
    return;
  }

  const classIds = (memberships || []).map(item => item.class_id);

  const myClasses = allClasses.filter(cls => classIds.includes(cls.id));

  if (!myClasses.length) {
    target.textContent = "Bạn chưa được xếp vào lớp học nào.";
    return;
  }

  target.innerHTML = myClasses.map(cls => {
    const course = allCourses.find(c => c.id === cls.course_id);

    return `
      <div style="padding:12px;border-bottom:1px solid #ffffff18">
        <strong>${escapeHTML(cls.name)}</strong>
        <p>${escapeHTML(course?.name || "Chưa liên kết khóa học")}</p>
      </div>
    `;
  }).join("");
}


/* =========================================================
   27. STUDENT VIEW - SCHEDULES
========================================================= */

async function loadStudentSchedules() {
  const target = $("studentScheduleList");
  if (!target || !currentProfile) return;

  const { data: memberships, error } = await supabaseClient
    .from("class_students")
    .select("class_id")
    .eq("student_id", currentProfile.id);

  if (error) {
    target.textContent = friendlyError(error);
    return;
  }

  const classIds = (memberships || []).map(item => item.class_id);

  const schedules = allSchedules
    .filter(item => classIds.includes(item.class_id))
    .sort((a, b) => new Date(a.study_date) - new Date(b.study_date));

  if (!schedules.length) {
    target.textContent = "Hiện chưa có lịch học.";
    return;
  }

  target.innerHTML = schedules.map(schedule => `
    <div style="padding:12px;border-bottom:1px solid #ffffff18">
      <strong>${escapeHTML(schedule.title || "Buổi học")}</strong>
      <p>${formatDate(schedule.study_date)}</p>
      <p>${escapeHTML(schedule.start_time || "")} - ${escapeHTML(schedule.end_time || "")}</p>
      ${schedule.meeting_url
        ? `<a href="${escapeHTML(schedule.meeting_url)}" target="_blank" rel="noopener noreferrer">Vào lớp học</a>`
        : ""}
    </div>
  `).join("");
}


/* =========================================================
   28. PLACEHOLDER FOR FUTURE MODULES
========================================================= */

function renderPlaceholder(moduleName) {
  const content = $("dashboardContent");
  if (!content) return;

  content.innerHTML = `
    <div class="app-panel">
      <h3>📌 ${escapeHTML(moduleName)}</h3>
      <div class="app-empty">
        Khu vực ${escapeHTML(moduleName)} đã được bố trí.
        Chức năng quản lý chi tiết sẽ được kết nối ở bước tiếp theo.
      </div>
    </div>
  `;
}


/* =========================================================
   29. ACCOUNT SETTINGS
========================================================= */

function renderSettings() {
  const content = $("dashboardContent");
  if (!content || !currentProfile) return;

  content.innerHTML = `
    <div class="app-panel">
      <h3>⚙️ Thông tin tài khoản</h3>

      <label>Họ và tên</label>
      <input class="app-input" value="${escapeHTML(currentProfile.full_name)}" disabled>

      <label>Email</label>
      <input class="app-input" value="${escapeHTML(currentProfile.email)}" disabled>

      <label>Vai trò</label>
      <input class="app-input" value="${escapeHTML(currentProfile.role)}" disabled>

      <button class="app-btn danger" onclick="handleLogout()">Đăng xuất</button>
    </div>
  `;
}


/* =========================================================
   30. APP MODAL
========================================================= */

function showAppModal(html) {
  closeAppModal();

  const modal = document.createElement("div");
  modal.className = "app-modal";
  modal.id = "appModal";

  modal.innerHTML = `
    <div class="app-modal-content">
      ${html}
    </div>
  `;

  modal.addEventListener("click", event => {
    if (event.target === modal) closeAppModal();
  });

  document.body.appendChild(modal);
}

function closeAppModal() {
  $("appModal")?.remove();
}


/* =========================================================
   31. LOGOUT
========================================================= */

async function handleLogout() {
  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) throw error;

    currentProfile = null;
    allStudents = [];
    allCourses = [];
    allClasses = [];
    allSchedules = [];

    restorePublicPage();

    showMessage("Bạn đã đăng xuất.", "success");

  } catch (error) {
    console.error(error);
    showMessage(friendlyError(error), "error");
  }
}


/* =========================================================
   32. MOBILE MENU
========================================================= */

function setupMobileMenu() {
  const toggle = $("menuToggle");
  const nav = $("navLinks");

  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    nav.classList.toggle("active");
  });
}


/* =========================================================
   33. CONNECT BUTTONS AND FORMS
========================================================= */

function setupAuthEvents() {
  const registerForm = $("registerForm");
  const loginForm = $("loginForm");
  const teacherForm = $("teacherLoginForm");

  if (registerForm && registerForm.tagName === "FORM") {
    registerForm.addEventListener("submit", registerStudent);
  }

  if (loginForm && loginForm.tagName === "FORM") {
    loginForm.addEventListener("submit", studentLogin);
  }

  if (teacherForm && teacherForm.tagName === "FORM") {
    teacherForm.addEventListener("submit", teacherLogin);
  }
}


/* =========================================================
   34. GLOBAL FUNCTIONS
========================================================= */

window.openAuthModal = openAuthModal;
window.closeAuthModal = closeAuthModal;

window.showLoginForm = showLoginForm;
window.showRegisterForm = showRegisterForm;
window.showTeacherLoginForm = showTeacherLoginForm;

window.registerStudent = registerStudent;
window.studentLogin = studentLogin;
window.teacherLogin = teacherLogin;

window.navigateDashboard = navigateDashboard;
window.handleLogout = handleLogout;

window.filterStudents = filterStudents;
window.updateStudentStatus = updateStudentStatus;

window.openCourseForm = openCourseForm;
window.saveCourse = saveCourse;
window.deleteCourse = deleteCourse;

window.openClassForm = openClassForm;
window.saveClass = saveClass;
window.deleteClass = deleteClass;

window.viewClassStudents = viewClassStudents;
window.openAddStudentToClass = openAddStudentToClass;
window.addStudentToClass = addStudentToClass;
window.removeStudentFromClass = removeStudentFromClass;

window.openScheduleForm = openScheduleForm;
window.saveSchedule = saveSchedule;
window.deleteSchedule = deleteSchedule;

window.closeAppModal = closeAppModal;


/* =========================================================
   35. INITIALIZE APPLICATION
========================================================= */

document.addEventListener("DOMContentLoaded", async () => {
  if (!isConfigured()) {
    console.error("Supabase chưa được cấu hình.");
    return;
  }

  setText("currentYear", new Date().getFullYear());

  setupMobileMenu();
  setupAuthEvents();

  await checkExistingSession();
});


/* =========================================================
   END OF QUYNH HANZII WORLD APP.JS
========================================================= */
