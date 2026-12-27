
/* =========================================================
   QUYNH HANZII WORLD
   APP.JS - AUTHENTICATION + TEACHER DASHBOARD
   STUDENTS + COURSES + CLASSES + SCHEDULES + ENROLLMENT
========================================================= */


/* =========================================================
   1. SUPABASE CONFIGURATION
========================================================= */

const SUPABASE_URL = "https://auhbjqdvfmyjllqqnmbf.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

let supabaseClient = null;

if (window.supabase) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}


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
   3. PAGE ELEMENTS
========================================================= */

const modal = document.getElementById("loginModal");
const authPanel = document.getElementById("authPanel");
const modalMessage = document.getElementById("modalMessage");

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");


/* =========================================================
   4. INITIALIZE
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("currentYear");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      mainNav.classList.toggle("open");
    });
  }

  checkExistingSession();
});


/* =========================================================
   5. COMMON HELPERS
========================================================= */

function isConfigured() {
  return Boolean(
    supabaseClient &&
    SUPABASE_URL &&
    SUPABASE_PUBLISHABLE_KEY
  );
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function setText(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("vi-VN");
}

function statusLabel(status) {
  const labels = {
    pending: "Chờ duyệt",
    approved: "Đã duyệt",
    rejected: "Đã từ chối"
  };

  return labels[status] || status || "Không xác định";
}

function getFriendlyError(error) {
  const message = String(error?.message || "");

  if (message.includes("Invalid login credentials")) {
    return "Email hoặc mật khẩu không chính xác.";
  }

  if (message.includes("User already registered")) {
    return "Email này đã được đăng ký.";
  }

  if (message.includes("Email not confirmed")) {
    return "Bạn cần xác nhận email trước khi đăng nhập.";
  }

  if (
    message.toLowerCase().includes("permission") ||
    message.toLowerCase().includes("row-level security")
  ) {
    return "Supabase đang chặn thao tác do chính sách phân quyền RLS.";
  }

  if (message.includes("duplicate key")) {
    return "Dữ liệu này đã tồn tại.";
  }

  return message || "Đã xảy ra lỗi. Vui lòng thử lại.";
}

function setFormLoading(form, loading) {
  const button = form?.querySelector('button[type="submit"]');

  if (!button) return;

  if (!button.dataset.originalText) {
    button.dataset.originalText = button.textContent;
  }

  button.disabled = loading;

  button.textContent = loading
    ? "Đang xử lý..."
    : button.dataset.originalText;
}


/* =========================================================
   6. LOGIN MODAL
========================================================= */

function openModal() {
  if (!modal) return;

  modal.classList.add("active");
  document.body.style.overflow = "hidden";

  if (authPanel) authPanel.innerHTML = "";

  showMessage("");
}

function closeModal() {
  if (!modal) return;

  modal.classList.remove("active");
  document.body.style.overflow = "";
}

function closeModalOutside(event) {
  if (event.target === modal) {
    closeModal();
  }
}

function showMessage(message) {
  if (modalMessage) {
    modalMessage.textContent = message || "";
  }
}

function resetAuthPanel() {
  if (authPanel) {
    authPanel.innerHTML = "";
  }

  showMessage("");
}

function showStudentOptions() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>Khu vực học sinh</h3>

      <button class="auth-submit"
        onclick="showStudentLogin()">
        Đăng nhập học sinh
      </button>

      <button class="auth-submit"
        onclick="showStudentRegister()">
        Đăng ký tài khoản mới
      </button>

      <button class="auth-back"
        onclick="resetAuthPanel()">
        ← Quay lại
      </button>
    </div>
  `;

  showMessage("");
}


/* =========================================================
   7. STUDENT LOGIN FORM
========================================================= */

function showStudentLogin() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="studentLoginForm">

      <h3>Đăng nhập học sinh</h3>

      <label>Email
        <input type="email"
          name="email"
          required
          autocomplete="email"
          placeholder="Nhập email">
      </label>

      <label>Mật khẩu
        <input type="password"
          name="password"
          required
          autocomplete="current-password"
          placeholder="Nhập mật khẩu">
      </label>

      <button class="auth-submit" type="submit">
        Đăng nhập
      </button>

      <div class="auth-switch">
        Chưa có tài khoản?
        <button type="button"
          onclick="showStudentRegister()">
          Đăng ký ngay
        </button>
      </div>

      <button class="auth-back"
        type="button"
        onclick="showStudentOptions()">
        ← Quay lại
      </button>

    </form>
  `;

  document.getElementById("studentLoginForm")
    .addEventListener("submit", handleStudentLogin);
}


/* =========================================================
   8. STUDENT REGISTER FORM
========================================================= */

function showStudentRegister() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="studentRegisterForm">

      <h3>Đăng ký học sinh</h3>

      <label>Họ và tên
        <input type="text"
          name="full_name"
          required
          placeholder="Nhập họ và tên">
      </label>

      <label>Email
        <input type="email"
          name="email"
          required
          autocomplete="email"
          placeholder="Nhập email">
      </label>

      <label>Mật khẩu
        <input type="password"
          name="password"
          minlength="8"
          required
          autocomplete="new-password"
          placeholder="Ít nhất 8 ký tự">
      </label>

      <label>Xác nhận mật khẩu
        <input type="password"
          name="confirm_password"
          required
          autocomplete="new-password"
          placeholder="Nhập lại mật khẩu">
      </label>

      <button class="auth-submit" type="submit">
        Tạo tài khoản học sinh
      </button>

      <div class="auth-switch">
        Đã có tài khoản?
        <button type="button"
          onclick="showStudentLogin()">
          Đăng nhập
        </button>
      </div>

      <button class="auth-back"
        type="button"
        onclick="showStudentOptions()">
        ← Quay lại
      </button>

    </form>
  `;

  document.getElementById("studentRegisterForm")
    .addEventListener("submit", handleStudentRegister);
}


/* =========================================================
   9. TEACHER LOGIN FORM
========================================================= */

function showTeacherLogin() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="teacherLoginForm">

      <h3>Đăng nhập giáo viên</h3>

      <label>Email giáo viên
        <input type="email"
          name="email"
          required
          autocomplete="username"
          placeholder="Email được cấp">
      </label>

      <label>Mật khẩu
        <input type="password"
          name="password"
          required
          autocomplete="current-password"
          placeholder="Mật khẩu giáo viên">
      </label>

      <button class="auth-submit" type="submit">
        Đăng nhập giáo viên
      </button>

      <button class="auth-back"
        type="button"
        onclick="resetAuthPanel()">
        ← Quay lại
      </button>

    </form>
  `;

  document.getElementById("teacherLoginForm")
    .addEventListener("submit", handleTeacherLogin);
}


/* =========================================================
   10. STUDENT REGISTRATION
========================================================= */

async function handleStudentRegister(event) {
  event.preventDefault();

  if (!isConfigured()) {
    showMessage("Chưa kết nối được Supabase.");
    return;
  }

  const form = event.currentTarget;
  const data = new FormData(form);

  const fullName = String(data.get("full_name") || "").trim();
  const email = String(data.get("email") || "").trim();
  const password = String(data.get("password") || "");
  const confirmPassword = String(data.get("confirm_password") || "");

  if (!fullName) {
    showMessage("Vui lòng nhập họ và tên.");
    return;
  }

  if (password.length < 8) {
    showMessage("Mật khẩu cần có ít nhất 8 ký tự.");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Mật khẩu xác nhận không trùng khớp.");
    return;
  }

  setFormLoading(form, true);

  try {
    const { data: result, error } =
      await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          }
        }
      });

    if (error) throw error;

    if (result.session) {
      await supabaseClient.auth.signOut();
    }

    showPendingStatus();

  } catch (error) {
    showMessage(getFriendlyError(error));
  } finally {
    setFormLoading(form, false);
  }
}


/* =========================================================
   11. STUDENT LOGIN
========================================================= */

async function handleStudentLogin(event) {
  event.preventDefault();

  if (!isConfigured()) {
    showMessage("Chưa kết nối được Supabase.");
    return;
  }

  const form = event.currentTarget;
  const data = new FormData(form);

  setFormLoading(form, true);

  try {
    const { data: result, error } =
      await supabaseClient.auth.signInWithPassword({
        email: String(data.get("email") || "").trim(),
        password: String(data.get("password") || "")
      });

    if (error) throw error;

    await verifyUserRole(result.user, "student");

  } catch (error) {
    showMessage(getFriendlyError(error));
  } finally {
    setFormLoading(form, false);
  }
}


/* =========================================================
   12. TEACHER LOGIN
========================================================= */

async function handleTeacherLogin(event) {
  event.preventDefault();

  if (!isConfigured()) {
    showMessage("Chưa kết nối được Supabase.");
    return;
  }

  const form = event.currentTarget;
  const data = new FormData(form);

  setFormLoading(form, true);

  try {
    const { data: result, error } =
      await supabaseClient.auth.signInWithPassword({
        email: String(data.get("email") || "").trim(),
        password: String(data.get("password") || "")
      });

    if (error) throw error;

    await verifyUserRole(result.user, "teacher");

  } catch (error) {
    showMessage(getFriendlyError(error));
  } finally {
    setFormLoading(form, false);
  }
}


/* =========================================================
   13. VERIFY USER ROLE
========================================================= */

async function verifyUserRole(user, expectedRole) {
  const { data: profile, error } = await supabaseClient
    .from("profiles")
    .select("id, full_name, email, role, approval_status")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error("Không thể kiểm tra hồ sơ tài khoản.");
  }

  if (!profile) {
    await supabaseClient.auth.signOut();
    throw new Error("Không tìm thấy hồ sơ người dùng.");
  }

  if (profile.approval_status !== "approved") {
    await supabaseClient.auth.signOut();

    if (expectedRole === "student") {
      showPendingStatus(profile.approval_status);
      return;
    }

    throw new Error("Tài khoản giáo viên chưa được kích hoạt.");
  }

  if (
    expectedRole === "student" &&
    profile.role !== "student"
  ) {
    await supabaseClient.auth.signOut();
    throw new Error("Tài khoản không thuộc khu vực học sinh.");
  }

  if (
    expectedRole === "teacher" &&
    !["teacher", "admin"].includes(profile.role)
  ) {
    await supabaseClient.auth.signOut();
    throw new Error("Tài khoản không có quyền giáo viên.");
  }

  currentProfile = profile;

  if (profile.role === "student") {
    await openStudentDashboard(profile);
  } else {
    closeModal();
    await openTeacherDashboard(profile);
  }
}


/* =========================================================
   14. PENDING STATUS
========================================================= */

function showPendingStatus(status = "pending") {
  if (!authPanel) return;

  const rejected = status === "rejected";

  authPanel.innerHTML = `
    <div class="auth-form">

      <h3>
        ${rejected
          ? "Tài khoản chưa được duyệt"
          : "Đăng ký thành công!"}
      </h3>

      <p style="color:#c9bfd9;text-align:center;">
        ${rejected
          ? "Vui lòng liên hệ giáo viên để được hỗ trợ."
          : "Tài khoản đang chờ giáo viên phê duyệt. Bạn có thể đăng nhập sau khi được duyệt."}
      </p>

      <button class="auth-submit"
        onclick="showStudentLogin()">
        Quay lại đăng nhập
      </button>

    </div>
  `;

  showMessage("");
}


/* =========================================================
   15. STUDENT DASHBOARD
========================================================= */

// MỞ TRANG HỌC SINH SAU KHI ĐĂNG NHẬP
async function openStudentDashboard(profile) {
  if (!profile || profile.role !== "student") {
    throw new Error("Tài khoản không có quyền truy cập khu vực học sinh.");
  }

  currentProfile = profile;

  // Đóng cửa sổ đăng nhập
  if (modal) {
    modal.classList.remove("active");
  }

  // Ẩn giao diện trang giới thiệu
  const publicElements = [
    document.querySelector(".site-header"),
    document.querySelector("body > main"),
    document.querySelector(".site-footer")
  ];

  publicElements.forEach(element => {
    if (element) {
      element.style.setProperty("display", "none", "important");
    }
  });

  document.querySelectorAll(".page-glow").forEach(element => {
    element.style.setProperty("display", "none", "important");
  });

  // Không để bảng giáo viên xuất hiện cùng lúc
  document.getElementById("adminDashboard")?.remove();

  // Thêm CSS trang học sinh
  addStudentDashboardStyles();

  // Tạo vùng hiển thị trang học sinh
  let dashboard = document.getElementById("studentDashboard");

  if (!dashboard) {
    dashboard = document.createElement("div");
    dashboard.id = "studentDashboard";
    document.body.appendChild(dashboard);
  }

  // Ép trang học sinh hiển thị trên cùng
  dashboard.hidden = false;
  dashboard.style.setProperty("display", "block", "important");
  dashboard.style.setProperty("visibility", "visible", "important");
  dashboard.style.setProperty("opacity", "1", "important");
  dashboard.style.setProperty("position", "fixed", "important");
  dashboard.style.setProperty("inset", "0", "important");
  dashboard.style.setProperty("z-index", "2147483647", "important");
  dashboard.style.setProperty("overflow-y", "auto", "important");

  document.body.style.overflow = "hidden";

  // Nội dung trang học sinh
  dashboard.innerHTML = `
    <div class="student-shell">

      <header class="student-topbar">
        <div class="student-brand">
          <div class="student-brand-mark">琼</div>
          <div>
            <strong>QUYNH HANZII WORLD</strong>
            <small>STUDENT LEARNING SPACE</small>
          </div>
        </div>

        <div class="student-top-actions">
          <button onclick="loadStudentDashboard()">
            ↻ Làm mới
          </button>

          <button onclick="handleLogout()">
            Đăng xuất ↗
          </button>
        </div>
      </header>

      <section class="student-welcome">
        <div class="student-eyebrow">
          WELCOME TO YOUR LEARNING SPACE
        </div>

        <h1>
          Xin chào, ${escapeHTML(profile.full_name || "Học sinh")} ✨
        </h1>

        <p>
          Chào mừng bạn đến với không gian học tập tiếng Trung
          của QUYNH HANZII WORLD.
          Dưới đây là các lớp học và lịch học của bạn.
        </p>
      </section>

      <section class="student-summary">

        <div class="student-stat">
          <span>Lớp học của tôi</span>
          <strong id="studentClassCount">...</strong>
        </div>

        <div class="student-stat">
          <span>Khóa học</span>
          <strong id="studentCourseCount">...</strong>
        </div>

        <div class="student-stat">
          <span>Buổi học đã lên lịch</span>
          <strong id="studentScheduleCount">...</strong>
        </div>

      </section>

      <section class="student-section">
        <h2>📚 Khóa học và lớp học của tôi</h2>

        <p class="student-muted">
          Bạn chỉ nhìn thấy những lớp mà giáo viên đã thêm
          tài khoản của bạn vào.
        </p>

        <div id="studentDashboardContent"></div>
      </section>

    </div>
  `;

  // Tải dữ liệu học sinh
  await loadStudentDashboard(profile);
}


/* =========================================================
   16. DASHBOARD STYLES
========================================================= */

function addDashboardStyles() {
  if (document.getElementById("adminDashboardStyles")) return;

  const style = document.createElement("style");

  style.id = "adminDashboardStyles";

  style.textContent = `
    #adminDashboard {
      position:fixed;
      inset:0;
      z-index:99999;
      display:flex;
      background:#100b25;
      color:#f7f2ff;
      font-family:'DM Sans','Noto Sans SC',sans-serif;
      overflow:hidden;
    }

    #adminDashboard * {
      box-sizing:border-box;
    }

    .admin-sidebar {
      width:260px;
      min-width:260px;
      height:100%;
      padding:24px 16px;
      background:linear-gradient(180deg,#1d1239,#110d27);
      border-right:1px solid rgba(255,255,255,.1);
      display:flex;
      flex-direction:column;
      overflow-y:auto;
    }

    .admin-brand {
      display:flex;
      align-items:center;
      gap:12px;
      padding:4px 8px 28px;
      border-bottom:1px solid rgba(255,255,255,.1);
    }

    .admin-brand-symbol {
      width:44px;
      height:44px;
      border-radius:14px;
      display:grid;
      place-items:center;
      color:#211331;
      font-size:25px;
      font-weight:800;
      background:linear-gradient(135deg,#ffe5a4,#dca9ff);
    }

    .admin-brand strong {
      display:block;
      font-size:13px;
      letter-spacing:1px;
    }

    .admin-brand small {
      display:block;
      color:#a99abf;
      font-size:9px;
      margin-top:4px;
    }

    .admin-menu-label {
      color:#9385ac;
      font-size:10px;
      letter-spacing:2px;
      padding:25px 12px 12px;
    }

    .admin-nav {
      display:flex;
      flex-direction:column;
      gap:7px;
    }

    .admin-nav button {
      width:100%;
      display:flex;
      align-items:center;
      gap:12px;
      text-align:left;
      padding:13px 14px;
      border:1px solid transparent;
      border-radius:12px;
      color:#c9bedb;
      background:transparent;
      font-size:13px;
      cursor:pointer;
      transition:.2s;
    }

    .admin-nav button:hover,
    .admin-nav button.active {
      color:#fff;
      background:linear-gradient(100deg,rgba(160,103,229,.28),rgba(76,192,211,.1));
      border-color:rgba(196,153,255,.25);
      box-shadow:0 4px 20px rgba(126,72,190,.12);
    }

    .admin-nav .nav-icon {
      width:22px;
      font-size:17px;
      text-align:center;
    }

    .admin-sidebar-bottom {
      margin-top:auto;
      padding-top:20px;
    }

    .admin-profile {
      display:flex;
      align-items:center;
      gap:10px;
      padding:13px 8px;
      border-top:1px solid rgba(255,255,255,.1);
    }

    .admin-avatar {
      width:38px;
      height:38px;
      border-radius:50%;
      background:linear-gradient(135deg,#b87aff,#55cbd2);
      display:grid;
      place-items:center;
      color:#180d2c;
      font-weight:800;
    }

    .admin-profile strong {
      display:block;
      font-size:12px;
    }

    .admin-profile small {
      display:block;
      color:#9c8db1;
      font-size:10px;
      margin-top:3px;
    }

    .admin-main {
      flex:1;
      min-width:0;
      height:100%;
      display:flex;
      flex-direction:column;
      overflow:hidden;
    }

    .admin-topbar {
      min-height:76px;
      padding:15px 30px;
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:15px;
      border-bottom:1px solid rgba(255,255,255,.09);
      background:rgba(22,15,43,.88);
    }

    .admin-topbar h2 {
      margin:0;
      font-size:19px;
    }

    .admin-topbar p {
      margin:5px 0 0;
      color:#a99bbd;
      font-size:11px;
    }

    .admin-top-actions {
      display:flex;
      align-items:center;
      gap:10px;
    }

    .admin-top-actions button {
      padding:10px 15px;
      border-radius:10px;
      border:1px solid rgba(255,255,255,.15);
      color:#eee4ff;
      background:#281a43;
      cursor:pointer;
    }

    .admin-content {
      flex:1;
      overflow-y:auto;
      padding:30px;
    }

    .admin-welcome {
      margin-bottom:25px;
    }

    .admin-welcome .eyebrow {
      color:#d8adff;
      font-size:10px;
      letter-spacing:2px;
    }

    .admin-welcome h1 {
      font-size:27px;
      margin:10px 0;
    }

    .admin-welcome p {
      color:#b7a9c9;
      font-size:13px;
    }

    .admin-stats {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:16px;
      margin-bottom:25px;
    }

    .admin-stat-card {
      padding:22px;
      border-radius:17px;
      border:1px solid rgba(255,255,255,.1);
      background:linear-gradient(140deg,#25183f,#17132e);
    }

    .admin-stat-card span {
      display:block;
      color:#b6a7c9;
      font-size:12px;
    }

    .admin-stat-card strong {
      display:block;
      margin-top:12px;
      font-size:29px;
      color:#f4d69b;
    }

    .admin-panel {
      border:1px solid rgba(255,255,255,.1);
      border-radius:17px;
      padding:22px;
      background:rgba(34,24,57,.75);
      margin-bottom:20px;
    }

    .admin-panel h3 {
      margin:0 0 8px;
      font-size:16px;
    }

    .admin-muted {
      color:#ac9dbc;
      font-size:12px;
    }

    .admin-toolbar {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      flex-wrap:wrap;
      margin:18px 0;
    }

    .admin-search {
      min-width:220px;
      max-width:380px;
      width:100%;
      padding:12px 15px;
      color:white;
      background:#17112c;
      border:1px solid #4b3b67;
      border-radius:10px;
      outline:none;
    }

    .admin-search:focus {
      border-color:#bb8cff;
    }

    .admin-tabs {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
    }

    .admin-tabs button {
      padding:10px 15px;
      border-radius:9px;
      border:1px solid #4b3b67;
      background:#211638;
      color:#d8cce9;
      cursor:pointer;
      font-size:12px;
    }

    .admin-tabs button.active {
      background:#7546a8;
      color:white;
      border-color:#b98be9;
    }

    .admin-table-wrap {
      width:100%;
      overflow-x:auto;
    }

    .admin-table {
      width:100%;
      border-collapse:collapse;
      min-width:650px;
      font-size:12px;
    }

    .admin-table th {
      color:#bba9d2;
      text-align:left;
      font-weight:600;
      padding:13px 10px;
      border-bottom:1px solid rgba(255,255,255,.12);
    }

    .admin-table td {
      padding:14px 10px;
      border-bottom:1px solid rgba(255,255,255,.07);
      color:#eee7f6;
    }

    .admin-status {
      display:inline-block;
      padding:5px 9px;
      border-radius:20px;
      font-size:10px;
      background:#44345e;
    }

    .admin-status.pending {
      color:#ffdb8d;
      background:#574324;
    }

    .admin-status.approved {
      color:#8ce6bd;
      background:#194a3c;
    }

    .admin-status.rejected {
      color:#ff9eae;
      background:#562b3b;
    }

    .admin-action {
      border:0;
      padding:7px 10px;
      margin:2px;
      border-radius:7px;
      color:white;
      font-size:11px;
      cursor:pointer;
    }

    .admin-action.approve {
      background:#16835d;
    }

    .admin-action.reject {
      background:#a5415c;
    }

    .admin-action.restore {
      background:#67499b;
    }

    .admin-empty {
      text-align:center;
      color:#a99bbd;
      padding:35px 12px;
      font-size:13px;
    }

    .admin-notice {
      padding:13px 16px;
      margin-bottom:18px;
      border-radius:10px;
      color:#d8c7f4;
      background:rgba(143,99,198,.13);
      border:1px solid rgba(180,135,228,.2);
      font-size:12px;
    }

    .admin-form-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:14px;
      margin-top:16px;
    }

    .admin-field {
      display:flex;
      flex-direction:column;
      gap:7px;
      min-width:0;
    }

    .admin-field.full {
      grid-column:1/-1;
    }

    .admin-field label {
      font-size:12px;
      color:#d9cce9;
    }

    .admin-input,
    .admin-select,
    .admin-textarea {
      width:100%;
      padding:12px 13px;
      border-radius:10px;
      border:1px solid #51406c;
      background:#17112c;
      color:#fff;
      font:inherit;
      font-size:13px;
      outline:none;
    }

    .admin-input:focus,
    .admin-select:focus,
    .admin-textarea:focus {
      border-color:#bd91f0;
    }

    .admin-select option {
      background:#211638;
      color:white;
    }

    .admin-textarea {
      min-height:85px;
      resize:vertical;
    }

    .admin-primary,
    .admin-secondary,
    .admin-danger {
      border:0;
      border-radius:10px;
      padding:11px 16px;
      color:white;
      cursor:pointer;
      font-size:12px;
      font-weight:600;
      margin:4px 4px 4px 0;
    }

    .admin-primary {
      background:linear-gradient(100deg,#8753c1,#477eaf);
    }

    .admin-secondary {
      background:#493365;
      border:1px solid #76589b;
    }

    .admin-danger {
      background:#963d59;
    }

    .admin-card-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:15px;
    }

    .admin-data-card {
      padding:18px;
      border:1px solid rgba(255,255,255,.12);
      border-radius:14px;
      background:linear-gradient(140deg,#25183f,#19132e);
      min-width:0;
    }

    .admin-data-card h4 {
      margin:0 0 8px;
      color:#f4d69b;
      font-size:15px;
    }

    .admin-data-card p {
      font-size:12px;
      color:#b9accb;
      line-height:1.6;
      overflow-wrap:anywhere;
    }

    .admin-schedule-item {
      padding:13px;
      margin-top:9px;
      border-radius:10px;
      background:#17112c;
      border:1px solid #45345f;
      font-size:12px;
      overflow-wrap:anywhere;
    }

    .admin-section-title {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      flex-wrap:wrap;
    }

    .admin-help {
      color:#a99bbd;
      font-size:11px;
      line-height:1.6;
    }

    @media(max-width:1000px) {
      .admin-sidebar {
        width:220px;
        min-width:220px;
      }

      .admin-stats {
        grid-template-columns:repeat(2,minmax(0,1fr));
      }

      .admin-content {
        padding:22px;
      }
    }

    @media(max-width:700px) {
      #adminDashboard {
        display:block;
        overflow:auto;
      }

      .admin-sidebar {
        width:100%;
        min-width:0;
        height:auto;
        padding:12px;
        border-right:0;
        border-bottom:1px solid rgba(255,255,255,.1);
      }

      .admin-brand {
        padding:4px 5px 12px;
      }

      .admin-menu-label {
        padding:12px 5px 8px;
      }

      .admin-nav {
        flex-direction:row;
        overflow-x:auto;
        padding-bottom:5px;
      }

      .admin-nav button {
        width:auto;
        min-width:max-content;
        padding:10px 12px;
      }

      .admin-nav .nav-icon {
        width:auto;
      }

      .admin-sidebar-bottom {
        display:none;
      }

      .admin-main {
        height:auto;
        min-height:65vh;
      }

      .admin-topbar {
        padding:14px 16px;
      }

      .admin-content {
        padding:16px;
      }

      .admin-stats {
        gap:9px;
      }

      .admin-stat-card {
        padding:15px;
      }

      .admin-stat-card strong {
        font-size:23px;
      }

      .admin-welcome h1 {
        font-size:22px;
      }

      .admin-search {
        max-width:none;
      }

      .admin-form-grid,
      .admin-card-grid {
        grid-template-columns:1fr;
      }

      .admin-field.full {
        grid-column:auto;
      }
    }
  `;

  document.head.appendChild(style);
}


/* =========================================================
   17. TEACHER DASHBOARD
========================================================= */

async function openTeacherDashboard(profile) {
  currentProfile = profile;

  closeModal();
  addDashboardStyles();

  document.querySelector(".site-header")
    ?.style.setProperty("display", "none");

  document.querySelector("body > main")
    ?.style.setProperty("display", "none");

  document.querySelector(".site-footer")
    ?.style.setProperty("display", "none");

  document.querySelectorAll(".page-glow").forEach(element => {
    element.style.display = "none";
  });

  let dashboard = document.getElementById("adminDashboard");

  if (!dashboard) {
    dashboard = document.createElement("div");
    dashboard.id = "adminDashboard";
    document.body.appendChild(dashboard);
  }

  document.body.style.overflow = "hidden";

  dashboard.innerHTML = `
    <aside class="admin-sidebar">

      <div class="admin-brand">
        <div class="admin-brand-symbol">琼</div>
        <div>
          <strong>QUYNH HANZII</strong>
          <small>TEACHER MANAGEMENT</small>
        </div>
      </div>

      <div class="admin-menu-label">MENU QUẢN TRỊ</div>

      <nav class="admin-nav">

        <button data-page="overview"
          onclick="navigateDashboard('overview')">
          <span class="nav-icon">⌂</span>
          Tổng quan
        </button>

        <button data-page="students"
          onclick="navigateDashboard('students')">
          <span class="nav-icon">♙</span>
          Quản lý học sinh
        </button>

        <button data-page="classes"
          onclick="navigateDashboard('classes')">
          <span class="nav-icon">▤</span>
          Quản lý lớp học
        </button>

        <button data-page="assignments"
          onclick="navigateDashboard('assignments')">
          <span class="nav-icon">✎</span>
          Bài tập
        </button>

        <button data-page="tests"
          onclick="navigateDashboard('tests')">
          <span class="nav-icon">▣</span>
          Bài kiểm tra
        </button>

        <button data-page="materials"
          onclick="navigateDashboard('materials')">
          <span class="nav-icon">▧</span>
          Tài liệu
        </button>

        <button data-page="submissions"
          onclick="navigateDashboard('submissions')">
          <span class="nav-icon">✉</span>
          Bài nộp
        </button>

        <button data-page="settings"
          onclick="navigateDashboard('settings')">
          <span class="nav-icon">⚙</span>
          Cài đặt
        </button>

      </nav>

      <div class="admin-sidebar-bottom">
        <div class="admin-profile">

          <div class="admin-avatar">
            ${escapeHTML(
              (profile.full_name || "G").charAt(0).toUpperCase()
            )}
          </div>

          <div>
            <strong>${escapeHTML(profile.full_name || "Giáo viên")}</strong>
            <small>
              ${profile.role === "admin"
                ? "Quản trị viên"
                : "Giáo viên"}
            </small>
          </div>

        </div>
      </div>

    </aside>

    <section class="admin-main">

      <header class="admin-topbar">

        <div>
          <h2 id="adminPageTitle">Tổng quan</h2>
          <p>QUYNH HANZII WORLD · Không gian quản trị</p>
        </div>

        <div class="admin-top-actions">
          <button onclick="loadDashboardPage()">
            ↻ Làm mới
          </button>

          <button onclick="handleLogout()">
            Đăng xuất ↗
          </button>
        </div>

      </header>

      <div class="admin-content" id="adminContent">
        <div class="admin-empty">
          Đang tải bảng điều khiển...
        </div>
      </div>

    </section>
  `;

  await navigateDashboard("overview");
}


/* =========================================================
   18. DASHBOARD NAVIGATION
========================================================= */

async function navigateDashboard(page) {
  activeDashboardPage = page;

  document.querySelectorAll(".admin-nav button")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.page === page
      );
    });

  const titles = {
    overview: "Tổng quan",
    students: "Quản lý học sinh",
    classes: "Quản lý lớp học",
    assignments: "Quản lý bài tập",
    tests: "Quản lý bài kiểm tra",
    materials: "Kho tài liệu",
    submissions: "Quản lý bài nộp",
    settings: "Cài đặt hệ thống"
  };

  setText("adminPageTitle", titles[page] || "Quản trị");

  await loadDashboardPage();
}


/* =========================================================
   19. LOAD DASHBOARD PAGE
========================================================= */

async function loadDashboardPage() {
  const content = document.getElementById("adminContent");

  if (!content) return;

  if (activeDashboardPage === "overview") {
    await renderOverview();
    return;
  }

  if (activeDashboardPage === "students") {
    await renderStudentManagement();
    return;
  }

  if (activeDashboardPage === "classes") {
    await renderClassManagement();
    return;
  }

  const descriptions = {
    assignments: "Khu vực quản lý bài tập.",
    tests: "Khu vực quản lý bài kiểm tra.",
    materials: "Khu vực quản lý tài liệu học tập.",
    submissions: "Khu vực theo dõi bài nộp của học sinh.",
    settings: "Quản lý thông tin và thiết lập hệ thống."
  };

  content.innerHTML = `
    <div class="admin-welcome">
      <div class="eyebrow">QUYNH HANZII WORLD</div>
      <h1>${escapeHTML(titlesForPage(activeDashboardPage))}</h1>
      <p>${escapeHTML(descriptions[activeDashboardPage] || "")}</p>
    </div>

    <div class="admin-panel">
      <h3>Chức năng chưa được kết nối</h3>
      <p class="admin-muted">
        Khu vực này chưa được triển khai đầy đủ.
        Cần xác nhận cấu trúc bảng dữ liệu trước khi kết nối.
      </p>
    </div>
  `;
}

function titlesForPage(page) {
  const titles = {
    classes: "Quản lý lớp học",
    assignments: "Quản lý bài tập",
    tests: "Quản lý bài kiểm tra",
    materials: "Kho tài liệu",
    submissions: "Quản lý bài nộp",
    settings: "Cài đặt hệ thống"
  };

  return titles[page] || "Quản trị";
}


/* =========================================================
   20. OVERVIEW
========================================================= */

async function renderOverview() {
  const content = document.getElementById("adminContent");

  if (!content) return;

  content.innerHTML = `
    <div class="admin-welcome">
      <div class="eyebrow">WELCOME BACK</div>

      <h1>
        Xin chào,
        ${escapeHTML(currentProfile?.full_name || "Giáo viên")} ✨
      </h1>

      <p>
        Chào mừng bạn đến với trung tâm quản trị
        QUYNH HANZII WORLD.
      </p>
    </div>

    <div class="admin-stats">

      <div class="admin-stat-card">
        <span>Tổng học sinh</span>
        <strong id="overviewTotal">...</strong>
      </div>

      <div class="admin-stat-card">
        <span>Chờ duyệt</span>
        <strong id="overviewPending">...</strong>
      </div>

      <div class="admin-stat-card">
        <span>Đã duyệt</span>
        <strong id="overviewApproved">...</strong>
      </div>

      <div class="admin-stat-card">
        <span>Đã từ chối</span>
        <strong id="overviewRejected">...</strong>
      </div>

    </div>

    <div class="admin-panel">
      <h3>Quản lý học sinh</h3>

      <p class="admin-muted">
        Theo dõi tài khoản mới đăng ký và phê duyệt quyền truy cập.
      </p>

      <button class="admin-primary"
        onclick="navigateDashboard('students')">
        Mở quản lý học sinh →
      </button>
    </div>

    <div class="admin-panel">
      <h3>Thông tin hệ thống</h3>

      <p class="admin-muted">
        Tài khoản: ${escapeHTML(currentProfile?.email || "")}
      </p>

      <p class="admin-muted">
        Quyền truy cập:
        ${currentProfile?.role === "admin"
          ? "Quản trị viên"
          : "Giáo viên"}
      </p>
    </div>
  `;

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("id, approval_status")
      .eq("role", "student");

    if (error) throw error;

    const students = data || [];

    setText("overviewTotal", students.length);

    setText(
      "overviewPending",
      students.filter(s => s.approval_status === "pending").length
    );

    setText(
      "overviewApproved",
      students.filter(s => s.approval_status === "approved").length
    );

    setText(
      "overviewRejected",
      students.filter(s => s.approval_status === "rejected").length
    );

  } catch (error) {
    console.error("Overview:", error);

    [
      "overviewTotal",
      "overviewPending",
      "overviewApproved",
      "overviewRejected"
    ].forEach(id => setText(id, "!"));
  }
}


/* =========================================================
   21. STUDENT MANAGEMENT
========================================================= */

async function renderStudentManagement() {
  const content = document.getElementById("adminContent");

  if (!content) return;

  content.innerHTML = `
    <div class="admin-welcome">
      <div class="eyebrow">STUDENT MANAGEMENT</div>
      <h1>Quản lý học sinh</h1>
      <p>Duyệt tài khoản và quản lý danh sách học sinh.</p>
    </div>

    <div class="admin-notice">
      ✦ Học sinh đăng ký mới sẽ ở trạng thái chờ duyệt.
    </div>

    <div class="admin-stats">

      <div class="admin-stat-card">
        <span>Tổng học sinh</span>
        <strong id="studentTotal">...</strong>
      </div>

      <div class="admin-stat-card">
        <span>Chờ duyệt</span>
        <strong id="studentPending">...</strong>
      </div>

      <div class="admin-stat-card">
        <span>Đã duyệt</span>
        <strong id="studentApproved">...</strong>
      </div>

      <div class="admin-stat-card">
        <span>Đã từ chối</span>
        <strong id="studentRejected">...</strong>
      </div>

    </div>

    <div class="admin-panel">

      <h3>Danh sách tài khoản</h3>

      <p class="admin-muted">
        Tìm kiếm và quản lý trạng thái học sinh.
      </p>

      <div class="admin-toolbar">

        <input class="admin-search"
          id="studentSearch"
          type="search"
          placeholder="Tìm theo tên hoặc email...">

        <div class="admin-tabs">

          <button data-filter="pending"
            onclick="filterStudents('pending')">
            Chờ duyệt
          </button>

          <button data-filter="approved"
            onclick="filterStudents('approved')">
            Đã duyệt
          </button>

          <button data-filter="rejected"
            onclick="filterStudents('rejected')">
            Đã từ chối
          </button>

          <button data-filter="all"
            onclick="filterStudents('all')">
            Tất cả
          </button>

        </div>

      </div>

      <div class="admin-table-wrap" id="studentTable">
        <div class="admin-empty">
          Đang tải danh sách học sinh...
        </div>
      </div>

    </div>
  `;

  document.getElementById("studentSearch")
    .addEventListener("input", renderStudentTable);

  currentStudentFilter = "pending";

  await loadStudents();

  filterStudents("pending");
}


/* =========================================================
   22. LOAD STUDENTS
========================================================= */

async function loadStudents() {
  const table = document.getElementById("studentTable");

  if (!table || !currentProfile) return;

  table.innerHTML = `
    <div class="admin-empty">Đang tải dữ liệu...</div>
  `;

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("id, full_name, email, role, approval_status, created_at")
      .eq("role", "student")
      .order("created_at", { ascending: false });

    if (error) throw error;

    allStudents = data || [];

    updateStudentCounts();
    renderStudentTable();

  } catch (error) {
    table.innerHTML = `
      <div class="admin-empty">
        Không thể tải danh sách học sinh.<br><br>
        ${escapeHTML(getFriendlyError(error))}
      </div>
    `;
  }
}


/* =========================================================
   23. STUDENT COUNTS
========================================================= */

function updateStudentCounts() {
  const count = status =>
    allStudents.filter(
      student => student.approval_status === status
    ).length;

  setText("studentTotal", allStudents.length);
  setText("studentPending", count("pending"));
  setText("studentApproved", count("approved"));
  setText("studentRejected", count("rejected"));
}


/* =========================================================
   24. FILTER STUDENTS
========================================================= */

function filterStudents(status) {
  currentStudentFilter = status;

  document.querySelectorAll(".admin-tabs button[data-filter]")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.filter === status
      );
    });

  renderStudentTable();
}


/* =========================================================
   25. RENDER STUDENT TABLE
========================================================= */

function renderStudentTable() {
  const table = document.getElementById("studentTable");

  if (!table) return;

  const keyword = (
    document.getElementById("studentSearch")?.value || ""
  ).trim().toLowerCase();

  const students = allStudents.filter(student => {
    const matchesStatus =
      currentStudentFilter === "all" ||
      student.approval_status === currentStudentFilter;

    const matchesSearch =
      (student.full_name || "").toLowerCase().includes(keyword) ||
      (student.email || "").toLowerCase().includes(keyword);

    return matchesStatus && matchesSearch;
  });

  if (!students.length) {
    table.innerHTML = `
      <div class="admin-empty">
        Không có học sinh phù hợp trong danh sách này.
      </div>
    `;

    return;
  }

  table.innerHTML = `
    <table class="admin-table">

      <thead>
        <tr>
          <th>Học sinh</th>
          <th>Email</th>
          <th>Ngày đăng ký</th>
          <th>Trạng thái</th>
          <th>Thao tác</th>
        </tr>
      </thead>

      <tbody>
        ${students.map(student => `
          <tr>

            <td>
              ${escapeHTML(student.full_name || "Chưa có tên")}
            </td>

            <td>
              ${escapeHTML(student.email || "")}
            </td>

            <td>
              ${formatDate(student.created_at)}
            </td>

            <td>
              <span class="admin-status ${escapeHTML(student.approval_status)}">
                ${statusLabel(student.approval_status)}
              </span>
            </td>

            <td>
              ${studentActions(student)}
            </td>

          </tr>
        `).join("")}
      </tbody>

    </table>
  `;
}


/* =========================================================
   26. STUDENT ACTIONS
========================================================= */

function studentActions(student) {
  if (student.approval_status === "pending") {
    return `
      <button class="admin-action approve"
        onclick="changeStudentStatus('${student.id}','approved')">
        Duyệt
      </button>

      <button class="admin-action reject"
        onclick="changeStudentStatus('${student.id}','rejected')">
        Từ chối
      </button>
    `;
  }

  if (student.approval_status === "rejected") {
    return `
      <button class="admin-action restore"
        onclick="changeStudentStatus('${student.id}','approved')">
        Khôi phục
      </button>
    `;
  }

  return `
    <button class="admin-action reject"
      onclick="changeStudentStatus('${student.id}','rejected')">
      Thu hồi duyệt
    </button>
  `;
}


/* =========================================================
   27. CHANGE STUDENT STATUS
========================================================= */

async function changeStudentStatus(studentId, newStatus) {
  if (
    !currentProfile ||
    !["teacher", "admin"].includes(currentProfile.role)
  ) {
    alert("Bạn không có quyền thực hiện thao tác này.");
    return;
  }

  const student = allStudents.find(
    item => item.id === studentId
  );

  if (!student) return;

  const action = newStatus === "approved"
    ? "duyệt"
    : "từ chối";

  if (!confirm(`Bạn có chắc chắn muốn ${action} tài khoản này?`)) {
    return;
  }

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .update({
        approval_status: newStatus
      })
      .eq("id", studentId)
      .eq("role", "student")
      .select("id, approval_status")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error(
        "Không cập nhật được. Hãy kiểm tra quyền RLS của bảng profiles."
      );
    }

    alert(
      newStatus === "approved"
        ? "Đã duyệt tài khoản học sinh."
        : "Đã cập nhật trạng thái từ chối."
    );

    await loadStudents();

  } catch (error) {
    alert("Lỗi: " + getFriendlyError(error));
  }
}


/* =========================================================
   28. LOAD COURSE, CLASS, SCHEDULE DATA
========================================================= */

async function loadClassData() {
  const [
    coursesResult,
    classesResult,
    schedulesResult
  ] = await Promise.all([

    supabaseClient
      .from("courses")
      .select("*")
      .order("created_at", { ascending: false }),

    supabaseClient
      .from("classes")
      .select("*")
      .order("created_at", { ascending: false }),

    supabaseClient
      .from("class_schedules")
      .select("*")
      .order("created_at", { ascending: false })

  ]);

  if (coursesResult.error) throw coursesResult.error;
  if (classesResult.error) throw classesResult.error;
  if (schedulesResult.error) throw schedulesResult.error;

  allCourses = coursesResult.data || [];
  allClasses = classesResult.data || [];
  allSchedules = schedulesResult.data || [];
}


/* =========================================================
   29. CLASS MANAGEMENT PAGE
========================================================= */

async function renderClassManagement() {
  const content = document.getElementById("adminContent");

  if (!content) return;

  content.innerHTML = `
    <div class="admin-empty">
      Đang tải khóa học và lớp học...
    </div>
  `;

  try {
    await loadClassData();

    content.innerHTML = `
      <div class="admin-welcome">
        <div class="eyebrow">COURSES & CLASSES</div>
        <h1>Quản lý khóa học và lớp học</h1>
        <p>
          Tạo khóa học, mở lớp và sắp xếp lịch học cho học sinh.
        </p>
      </div>

      <div class="admin-stats">

        <div class="admin-stat-card">
          <span>Tổng khóa học</span>
          <strong>${allCourses.length}</strong>
        </div>

        <div class="admin-stat-card">
          <span>Tổng lớp học</span>
          <strong>${allClasses.length}</strong>
        </div>

        <div class="admin-stat-card">
          <span>Lịch học đã tạo</span>
          <strong>${allSchedules.length}</strong>
        </div>

        <div class="admin-stat-card">
          <span>Giáo viên quản lý</span>
          <strong>1</strong>
        </div>

      </div>

      <div class="admin-panel">

        <div class="admin-section-title">
          <div>
            <h3>① Tạo khóa học mới</h3>
            <p class="admin-muted">
              Ví dụ: HSK 1, HSK 2, HSK 3, Giao tiếp tiếng Trung.
            </p>
          </div>
        </div>

        <form id="courseForm" class="admin-form-grid">

          <div class="admin-field">
            <label>Tên khóa học *</label>
            <input class="admin-input"
              name="name"
              required
              placeholder="Ví dụ: Khóa học HSK 1">
          </div>

          <div class="admin-field">
            <label>Trình độ</label>
            <input class="admin-input"
              name="level"
              placeholder="Ví dụ: HSK 1">
          </div>

          <div class="admin-field full">
            <label>Mô tả khóa học</label>
            <textarea class="admin-textarea"
              name="description"
              placeholder="Giới thiệu nội dung khóa học..."></textarea>
          </div>

          <div class="admin-field full">
            <button class="admin-primary" type="submit">
              ＋ Tạo khóa học
            </button>
          </div>

        </form>

      </div>

      <div class="admin-panel">

        <h3>② Danh sách khóa học</h3>

        <div id="courseList" class="admin-card-grid">
          ${renderCourseCards()}
        </div>

      </div>

      <div class="admin-panel">

        <h3>③ Tạo lớp học mới</h3>

        <p class="admin-muted">
          Chọn khóa học tương ứng để phân loại lớp.
        </p>

        <form id="classForm" class="admin-form-grid">

          <div class="admin-field">
            <label>Tên lớp học *</label>
            <input class="admin-input"
              name="name"
              required
              placeholder="Ví dụ: HSK 1 - Lớp tối thứ 2, 4, 6">
          </div>

          <div class="admin-field">
            <label>Thuộc khóa học</label>

            <select class="admin-select" name="course_id">
              <option value="">-- Chưa chọn khóa học --</option>

              ${allCourses.map(course => `
                <option value="${course.id}">
                  ${escapeHTML(course.name)}
                </option>
              `).join("")}

            </select>
          </div>

          <div class="admin-field full">
            <label>Mô tả lớp học</label>
            <textarea class="admin-textarea"
              name="description"
              placeholder="Thông tin về lớp học..."></textarea>
          </div>

          <div class="admin-field full">
            <button class="admin-primary" type="submit">
              ＋ Tạo lớp học
            </button>
          </div>

        </form>

      </div>

      <div class="admin-panel">

        <h3>④ Danh sách lớp học và lịch học</h3>

        <p class="admin-muted">
          Mỗi lớp có thể tạo nhiều lịch học.
          Lịch có thể lặp lại hàng tuần hoặc tổ chức vào một ngày cụ thể.
        </p>

        <div id="classList" class="admin-card-grid">
          ${renderClassCards()}
        </div>

      </div>
    `;

    document.getElementById("courseForm")
      .addEventListener("submit", saveCourse);

    document.getElementById("classForm")
      .addEventListener("submit", saveClass);

  } catch (error) {
    content.innerHTML = `
      <div class="admin-panel">
        <h3>Không thể tải dữ liệu lớp học</h3>

        <p class="admin-muted">
          ${escapeHTML(getFriendlyError(error))}
        </p>

        <button class="admin-primary"
          onclick="loadDashboardPage()">
          Thử lại
        </button>
      </div>
    `;
  }
}


/* =========================================================
   30. COURSE CARDS
========================================================= */

function renderCourseCards() {
  if (!allCourses.length) {
    return `
      <div class="admin-empty">
        Chưa có khóa học nào. Hãy tạo khóa học đầu tiên.
      </div>
    `;
  }

  return allCourses.map(course => {
    const numberOfClasses = allClasses.filter(
      item => item.course_id === course.id
    ).length;

    return `
      <div class="admin-data-card">

        <h4>${escapeHTML(course.name)}</h4>

        <p>
          <strong>Trình độ:</strong>
          ${escapeHTML(course.level || "Chưa phân loại")}
        </p>

        <p>
          ${escapeHTML(course.description || "Chưa có mô tả.")}
        </p>

        <p>
          <strong>Số lớp:</strong> ${numberOfClasses}
        </p>

        <button class="admin-secondary"
          onclick="editCourse('${course.id}')">
          Sửa khóa học
        </button>

        <button class="admin-danger"
          onclick="deleteCourse('${course.id}')">
          Xóa
        </button>

      </div>
    `;
  }).join("");
}


/* =========================================================
   31. SAVE COURSE
========================================================= */

async function saveCourse(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = new FormData(form);

  const name = String(data.get("name") || "").trim();
  const level = String(data.get("level") || "").trim();
  const description = String(data.get("description") || "").trim();

  if (!name) {
    alert("Vui lòng nhập tên khóa học.");
    return;
  }

  const button = form.querySelector('button[type="submit"]');

  button.disabled = true;
  button.textContent = "Đang lưu...";

  try {
    const { error } = await supabaseClient
      .from("courses")
      .insert({
        teacher_id: currentProfile.id,
        name,
        level,
        description,
        status: "active"
      });

    if (error) throw error;

    alert("Đã tạo khóa học thành công.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể tạo khóa học: " +
      getFriendlyError(error)
    );

    button.disabled = false;
    button.textContent = "＋ Tạo khóa học";
  }
}


/* =========================================================
   32. EDIT COURSE
========================================================= */

async function editCourse(courseId) {
  const course = allCourses.find(
    item => item.id === courseId
  );

  if (!course) return;

  const name = prompt("Tên khóa học:", course.name);

  if (name === null) return;

  if (!name.trim()) {
    alert("Tên khóa học không được để trống.");
    return;
  }

  const level = prompt(
    "Trình độ:",
    course.level || ""
  );

  if (level === null) return;

  const description = prompt(
    "Mô tả khóa học:",
    course.description || ""
  );

  if (description === null) return;

  try {
    const { error } = await supabaseClient
      .from("courses")
      .update({
        name: name.trim(),
        level: level.trim(),
        description: description.trim(),
        updated_at: new Date().toISOString()
      })
      .eq("id", courseId);

    if (error) throw error;

    alert("Đã cập nhật khóa học.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể sửa khóa học: " +
      getFriendlyError(error)
    );
  }
}


/* =========================================================
   33. DELETE COURSE
========================================================= */

async function deleteCourse(courseId) {
  const course = allCourses.find(
    item => item.id === courseId
  );

  if (!course) return;

  const linkedClasses = allClasses.filter(
    item => item.course_id === courseId
  );

  if (linkedClasses.length) {
    alert(
      "Khóa học này đang có lớp học. " +
      "Hãy chuyển hoặc xóa các lớp liên quan trước."
    );

    return;
  }

  if (!confirm(
    `Bạn có chắc muốn xóa khóa học "${course.name}"?`
  )) {
    return;
  }

  try {
    const { error } = await supabaseClient
      .from("courses")
      .delete()
      .eq("id", courseId);

    if (error) throw error;

    alert("Đã xóa khóa học.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể xóa khóa học: " +
      getFriendlyError(error)
    );
  }
}


/* =========================================================
   34. SAVE CLASS
========================================================= */

async function saveClass(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = new FormData(form);

  const name = String(data.get("name") || "").trim();
  const courseId = String(data.get("course_id") || "").trim();
  const description = String(data.get("description") || "").trim();

  if (!name) {
    alert("Vui lòng nhập tên lớp học.");
    return;
  }

  const button = form.querySelector('button[type="submit"]');

  button.disabled = true;
  button.textContent = "Đang lưu...";

  try {
    const { error } = await supabaseClient
      .from("classes")
      .insert({
        teacher_id: currentProfile.id,
        name,
        course_id: courseId || null,
        description,
        status: "active"
      });

    if (error) throw error;

    alert("Đã tạo lớp học thành công.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể tạo lớp học: " +
      getFriendlyError(error)
    );

    button.disabled = false;
    button.textContent = "＋ Tạo lớp học";
  }
}


/* =========================================================
   35. CLASS CARDS
========================================================= */

function renderClassCards() {
  if (!allClasses.length) {
    return `
      <div class="admin-empty">
        Chưa có lớp học nào. Hãy tạo lớp đầu tiên.
      </div>
    `;
  }

  return allClasses.map(classItem => {
    const course = allCourses.find(
      item => item.id === classItem.course_id
    );

    const schedules = allSchedules.filter(
      item => item.class_id === classItem.id
    );

    return `
      <div class="admin-data-card">

        <h4>${escapeHTML(classItem.name)}</h4>

        <p>
          <strong>Khóa học:</strong>
          ${escapeHTML(course?.name || "Chưa gắn khóa học")}
        </p>

        <p>
          ${escapeHTML(classItem.description || "Chưa có mô tả.")}
        </p>

        <div class="admin-schedule-item">

          <strong>Lịch học (${schedules.length})</strong>

          ${schedules.length
            ? schedules.map(schedule => `
              <div style="padding-top:9px;border-top:1px solid #45345f;margin-top:8px;">

                ${formatSchedule(schedule)}

                <br>

                <button class="admin-danger"
                  onclick="deleteSchedule('${schedule.id}')">
                  Xóa lịch
                </button>

              </div>
            `).join("")
            : `<p>Chưa có lịch học.</p>`
          }

        </div>

        <button class="admin-primary"
          onclick="showScheduleForm('${classItem.id}')">
          ＋ Thêm lịch học
        </button>

        <button class="admin-primary"
          onclick="showClassStudents('${classItem.id}')">
          ♙ Quản lý học sinh
        </button>

        <button class="admin-secondary"
          onclick="editClass('${classItem.id}')">
          Sửa lớp
        </button>

        <button class="admin-danger"
          onclick="deleteClass('${classItem.id}')">
          Xóa lớp
        </button>

        <div id="scheduleForm-${classItem.id}"></div>

        <div id="classStudents-${classItem.id}"></div>

      </div>
    `;
  }).join("");
}


/* =========================================================
   36. EDIT CLASS
========================================================= */

async function editClass(classId) {
  const classItem = allClasses.find(
    item => item.id === classId
  );

  if (!classItem) return;

  const name = prompt(
    "Tên lớp học:",
    classItem.name
  );

  if (name === null) return;

  if (!name.trim()) {
    alert("Tên lớp không được để trống.");
    return;
  }

  const description = prompt(
    "Mô tả lớp học:",
    classItem.description || ""
  );

  if (description === null) return;

  const courseOptions = allCourses.map(
    (course, index) => `${index + 1}. ${course.name}`
  ).join("\n");

  let courseId = classItem.course_id || "";

  if (allCourses.length) {
    const currentIndex = allCourses.findIndex(
      course => course.id === courseId
    );

    const selected = prompt(
      "Chọn số thứ tự khóa học muốn gắn cho lớp:\n" +
      "0. Không gắn khóa học\n" +
      courseOptions,
      String(currentIndex >= 0 ? currentIndex + 1 : 0)
    );

    if (selected === null) return;

    const number = Number(selected);

    if (
      !Number.isInteger(number) ||
      number < 0 ||
      number > allCourses.length
    ) {
      alert("Số thứ tự khóa học không hợp lệ.");
      return;
    }

    courseId = number === 0
      ? ""
      : allCourses[number - 1].id;
  }

  try {
    const { error } = await supabaseClient
      .from("classes")
      .update({
        name: name.trim(),
        description: description.trim(),
        course_id: courseId || null
      })
      .eq("id", classId);

    if (error) throw error;

    alert("Đã cập nhật lớp học.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể sửa lớp: " +
      getFriendlyError(error)
    );
  }
}


/* =========================================================
   37. DELETE CLASS
========================================================= */

async function deleteClass(classId) {
  const classItem = allClasses.find(
    item => item.id === classId
  );

  if (!classItem) return;

  if (!confirm(
    `Bạn có chắc muốn xóa lớp "${classItem.name}"?\n` +
    "Các dữ liệu liên quan có thể bị ảnh hưởng."
  )) {
    return;
  }

  try {
    const { error } = await supabaseClient
      .from("classes")
      .delete()
      .eq("id", classId);

    if (error) throw error;

    alert("Đã xóa lớp học.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể xóa lớp: " +
      getFriendlyError(error)
    );
  }
}


/* =========================================================
   38. ADD SCHEDULE FORM
========================================================= */

function showScheduleForm(classId) {
  const holder = document.getElementById(
    `scheduleForm-${classId}`
  );

  if (!holder) return;

  holder.innerHTML = `
    <div class="admin-schedule-item">

      <h4>Thêm lịch học</h4>

      <form onsubmit="saveSchedule(event, '${classId}')"
        class="admin-form-grid">

        <div class="admin-field full">
          <label>Tên buổi học</label>

          <input class="admin-input"
            name="title"
            placeholder="Ví dụ: Buổi 1 - Bài 1"
            required>
        </div>

        <div class="admin-field">
          <label>Loại lịch</label>

          <select class="admin-select"
            name="schedule_type"
            onchange="toggleScheduleType(this, '${classId}')">

            <option value="weekly">
              Lặp lại hàng tuần
            </option>

            <option value="specific">
              Một ngày cụ thể
            </option>

          </select>
        </div>

        <div class="admin-field" id="weeklyField-${classId}">
          <label>Thứ trong tuần</label>

          <select class="admin-select" name="day_of_week">
            <option value="1">Thứ Hai</option>
            <option value="2">Thứ Ba</option>
            <option value="3">Thứ Tư</option>
            <option value="4">Thứ Năm</option>
            <option value="5">Thứ Sáu</option>
            <option value="6">Thứ Bảy</option>
            <option value="0">Chủ nhật</option>
          </select>
        </div>

        <div class="admin-field"
          id="specificField-${classId}"
          style="display:none;">

          <label>Ngày học</label>

          <input class="admin-input"
            type="date"
            name="study_date">

        </div>

        <div class="admin-field">
          <label>Giờ bắt đầu</label>

          <input class="admin-input"
            type="time"
            name="start_time"
            required>
        </div>

        <div class="admin-field">
          <label>Giờ kết thúc</label>

          <input class="admin-input"
            type="time"
            name="end_time"
            required>
        </div>

        <div class="admin-field">
          <label>Hình thức học</label>

          <select class="admin-select" name="learning_mode">
            <option value="online">Trực tuyến</option>
            <option value="offline">Trực tiếp</option>
            <option value="hybrid">Kết hợp</option>
          </select>
        </div>

        <div class="admin-field">
          <label>Địa điểm học</label>

          <input class="admin-input"
            name="location"
            placeholder="Địa điểm nếu học trực tiếp">
        </div>

        <div class="admin-field full">
          <label>Đường link học trực tuyến</label>

          <input class="admin-input"
            type="url"
            name="meeting_url"
            placeholder="https://meet.google.com/...">
        </div>

        <div class="admin-field full">
          <label>Ghi chú</label>

          <textarea class="admin-textarea"
            name="notes"
            placeholder="Nội dung cần lưu ý..."></textarea>
        </div>

        <div class="admin-field full">

          <button class="admin-primary" type="submit">
            Lưu lịch học
          </button>

          <button class="admin-secondary"
            type="button"
            onclick="document.getElementById('scheduleForm-${classId}').innerHTML=''">
            Đóng
          </button>

        </div>

      </form>

    </div>
  `;
}


/* =========================================================
   39. TOGGLE SCHEDULE TYPE
========================================================= */

function toggleScheduleType(select, classId) {
  const weekly = document.getElementById(
    `weeklyField-${classId}`
  );

  const specific = document.getElementById(
    `specificField-${classId}`
  );

  if (!weekly || !specific) return;

  const isWeekly = select.value === "weekly";

  weekly.style.display = isWeekly ? "flex" : "none";
  specific.style.display = isWeekly ? "none" : "flex";
}


/* =========================================================
   40. SAVE SCHEDULE
========================================================= */

async function saveSchedule(event, classId) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = new FormData(form);

  const scheduleType = data.get("schedule_type");

  const startTime = data.get("start_time");
  const endTime = data.get("end_time");

  if (!startTime || !endTime || endTime <= startTime) {
    alert("Giờ kết thúc phải sau giờ bắt đầu.");
    return;
  }

  const studyDate = data.get("study_date");

  if (scheduleType === "specific" && !studyDate) {
    alert("Vui lòng chọn ngày học.");
    return;
  }

  const title = String(data.get("title") || "").trim();

  if (!title) {
    alert("Vui lòng nhập tên buổi học.");
    return;
  }

  const schedule = {
    teacher_id: currentProfile.id,
    class_id: classId,
    title,

    day_of_week: scheduleType === "weekly"
      ? Number(data.get("day_of_week"))
      : null,

    study_date: scheduleType === "specific"
      ? studyDate
      : null,

    start_time: startTime,
    end_time: endTime,

    learning_mode: data.get("learning_mode"),

    meeting_url:
      String(data.get("meeting_url") || "").trim() || null,

    location:
      String(data.get("location") || "").trim() || null,

    notes:
      String(data.get("notes") || "").trim() || null
  };

  const button = form.querySelector('button[type="submit"]');

  button.disabled = true;
  button.textContent = "Đang lưu...";

  try {
    const { error } = await supabaseClient
      .from("class_schedules")
      .insert(schedule);

    if (error) throw error;

    alert("Đã lưu lịch học thành công.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể lưu lịch học: " +
      getFriendlyError(error)
    );

    button.disabled = false;
    button.textContent = "Lưu lịch học";
  }
}


/* =========================================================
   41. FORMAT SCHEDULE
========================================================= */

function formatSchedule(schedule) {
  const days = [
    "Chủ nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy"
  ];

  const dateText = schedule.study_date
    ? formatDate(schedule.study_date)
    : days[schedule.day_of_week] || "Chưa chọn ngày";

  const modeLabels = {
    online: "Trực tuyến",
    offline: "Trực tiếp",
    hybrid: "Kết hợp"
  };

  const mode =
    modeLabels[schedule.learning_mode] ||
    schedule.learning_mode ||
    "";

  const start = String(schedule.start_time || "").slice(0, 5);
  const end = String(schedule.end_time || "").slice(0, 5);

  return `
    <strong>
      ${escapeHTML(schedule.title || "Buổi học")}
    </strong>

    <br>

    ${escapeHTML(dateText)}
    · ${escapeHTML(start)}
    – ${escapeHTML(end)}

    <br>

    Hình thức: ${escapeHTML(mode)}

    <br>

    ${schedule.location
      ? `Địa điểm: ${escapeHTML(schedule.location)}<br>`
      : ""
    }

    ${schedule.meeting_url
      ? `Link học:
        <a href="${escapeHTML(schedule.meeting_url)}"
          target="_blank"
          rel="noopener noreferrer"
          style="color:#8edfe8;">
          Mở phòng học
        </a>
        <br>`
      : ""
    }

    ${schedule.notes
      ? `Ghi chú: ${escapeHTML(schedule.notes)}`
      : ""
    }
  `;
}


/* =========================================================
   42. DELETE SCHEDULE
========================================================= */

async function deleteSchedule(scheduleId) {
  if (!confirm("Bạn có chắc muốn xóa lịch học này?")) {
    return;
  }

  try {
    const { error } = await supabaseClient
      .from("class_schedules")
      .delete()
      .eq("id", scheduleId);

    if (error) throw error;

    alert("Đã xóa lịch học.");

    await renderClassManagement();

  } catch (error) {
    alert(
      "Không thể xóa lịch học: " +
      getFriendlyError(error)
    );
  }
}


/* =========================================================
   43. CLASS STUDENT ENROLLMENT
========================================================= */

async function showClassStudents(classId) {
  const holder = document.getElementById(
    `classStudents-${classId}`
  );

  if (!holder) return;

  holder.innerHTML = `
    <div class="admin-schedule-item">
      <p>Đang tải danh sách học sinh...</p>
    </div>
  `;

  try {
    const { data: members, error: membersError } =
      await supabaseClient
        .from("class_students")
        .select("id, student_id, joined_at")
        .eq("class_id", classId)
        .order("joined_at", { ascending: false });

    if (membersError) throw membersError;

    const memberIds = (members || []).map(
      member => member.student_id
    );

    let memberProfiles = [];

    if (memberIds.length) {
      const { data, error } = await supabaseClient
        .from("profiles")
        .select("id, full_name, email, role, approval_status")
        .in("id", memberIds);

      if (error) throw error;

      memberProfiles = data || [];
    }

    const { data: availableStudents, error: studentsError } =
      await supabaseClient
        .from("profiles")
        .select("id, full_name, email")
        .eq("role", "student")
        .eq("approval_status", "approved")
        .order("full_name");

    if (studentsError) throw studentsError;

    const enrolledIds = memberIds;

    const available = (availableStudents || []).filter(
      student => !enrolledIds.includes(student.id)
    );

    holder.innerHTML = `
      <div class="admin-schedule-item">

        <h4>♙ Quản lý học sinh trong lớp</h4>

        <p class="admin-muted">
          Hiện có ${(members || []).length} học sinh trong lớp này.
        </p>

        <div class="admin-field">

          <label>Chọn học sinh đã được duyệt</label>

          <select class="admin-select"
            id="student-select-${classId}">

            <option value="">-- Chọn học sinh --</option>

            ${available.map(student => `
              <option value="${student.id}">
                ${escapeHTML(student.full_name || "Chưa có tên")}
                — ${escapeHTML(student.email || "")}
              </option>
            `).join("")}

          </select>

        </div>

        <button class="admin-primary"
          onclick="addStudentToClass('${classId}')">
          ＋ Thêm học sinh vào lớp
        </button>

        <hr style="border-color:#45345f;margin:16px 0;">

        <h4>Danh sách thành viên</h4>

        ${(members || []).length
          ? members.map(member => {
              const student = memberProfiles.find(
                item => item.id === member.student_id
              );

              return `
                <div class="admin-schedule-item">

                  <strong>
                    ${escapeHTML(student?.full_name || "Học sinh")}
                  </strong>

                  <p>
                    ${escapeHTML(student?.email || "Không có email")}
                  </p>

                  <p class="admin-help">
                    Trạng thái:
                    ${statusLabel(student?.approval_status)}
                  </p>

                  <p class="admin-help">
                    Ngày tham gia: ${formatDate(member.joined_at)}
                  </p>

                  <button class="admin-danger"
                    onclick="removeStudentFromClass('${classId}','${member.student_id}')">
                    Xóa khỏi lớp
                  </button>

                </div>
              `;
            }).join("")
          : `
            <p class="admin-empty">
              Lớp chưa có học sinh nào.
            </p>
          `
        }

        <button class="admin-secondary"
          onclick="showClassStudents('${classId}')">
          ↻ Làm mới danh sách
        </button>

      </div>
    `;

  } catch (error) {
    holder.innerHTML = `
      <div class="admin-schedule-item">

        <p>Không thể tải danh sách học sinh.</p>

        <p class="admin-help">
          ${escapeHTML(getFriendlyError(error))}
        </p>

        <button class="admin-secondary"
          onclick="showClassStudents('${classId}')">
          Thử lại
        </button>

      </div>
    `;
  }
}


/* =========================================================
   44. ADD STUDENT TO CLASS
========================================================= */

async function addStudentToClass(classId) {
  const select = document.getElementById(
    `student-select-${classId}`
  );

  const studentId = select?.value;

  if (!studentId) {
    alert("Vui lòng chọn học sinh.");
    return;
  }

  try {
    const { data: existing, error: checkError } =
      await supabaseClient
        .from("class_students")
        .select("id")
        .eq("class_id", classId)
        .eq("student_id", studentId)
        .maybeSingle();

    if (checkError) throw checkError;

    if (existing) {
      alert("Học sinh này đã có trong lớp.");
      return;
    }

    const { error } = await supabaseClient
      .from("class_students")
      .insert({
        class_id: classId,
        student_id: studentId
      });

    if (error) throw error;

    alert("Đã thêm học sinh vào lớp thành công.");

    await showClassStudents(classId);

  } catch (error) {
    alert(
      "Không thể thêm học sinh: " +
      getFriendlyError(error)
    );
  }
}


/* =========================================================
   45. REMOVE STUDENT FROM CLASS
========================================================= */

async function removeStudentFromClass(classId, studentId) {
  if (!confirm(
    "Bạn có chắc muốn xóa học sinh này khỏi lớp?"
  )) {
    return;
  }

  try {
    const { error } = await supabaseClient
      .from("class_students")
      .delete()
      .eq("class_id", classId)
      .eq("student_id", studentId);

    if (error) throw error;

    alert("Đã xóa học sinh khỏi lớp.");

    await showClassStudents(classId);

  } catch (error) {
    alert(
      "Không thể xóa học sinh: " +
      getFriendlyError(error)
    );
  }
}


/* =========================================================
   46. CHECK EXISTING SESSION
========================================================= */

async function checkExistingSession() {
  if (!isConfigured()) {
    console.error("Supabase chưa được cấu hình.");
    return;
  }

  try {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) throw error;

    if (!data.session) return;

    const user = data.session.user;

    const { data: profile, error: profileError } =
      await supabaseClient
        .from("profiles")
        .select("id, full_name, email, role, approval_status")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError || !profile) return;

    if (profile.approval_status !== "approved") {
      return;
    }

    currentProfile = profile;

    if (profile.role === "student") {
      openModal();
      await openStudentDashboard(profile);

    } else if (
      ["teacher", "admin"].includes(profile.role)
    ) {
      await openTeacherDashboard(profile);
    }

  } catch (error) {
    console.error("Session check:", error);
  }
}


/* =========================================================
   47. LOGOUT
========================================================= */

async function handleLogout() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Không thể đăng xuất. Vui lòng thử lại.");
    return;
  }

  currentProfile = null;

  allStudents = [];
  allCourses = [];
  allClasses = [];
  allSchedules = [];

  document.getElementById("adminDashboard")?.remove();

  document.querySelector(".site-header")
    ?.style.removeProperty("display");

  document.querySelector("body > main")
    ?.style.removeProperty("display");

  document.querySelector(".site-footer")
    ?.style.removeProperty("display");

  document.querySelectorAll(".page-glow").forEach(element => {
    element.style.removeProperty("display");
  });

  document.body.style.overflow = "";

  if (authPanel) {
    authPanel.innerHTML = "";
  }

  openModal();
  showStudentOptions();
  showMessage("Bạn đã đăng xuất.");
}


/* =========================================================
   48. EXPOSE FUNCTIONS FOR HTML BUTTONS
========================================================= */

window.openModal = openModal;
window.closeModal = closeModal;
window.closeModalOutside = closeModalOutside;

window.showStudentOptions = showStudentOptions;
window.showStudentLogin = showStudentLogin;
window.showStudentRegister = showStudentRegister;
window.showTeacherLogin = showTeacherLogin;

window.handleLogout = handleLogout;
window.resetAuthPanel = resetAuthPanel;

window.navigateDashboard = navigateDashboard;
window.loadDashboardPage = loadDashboardPage;

window.filterStudents = filterStudents;
window.loadStudents = loadStudents;
window.changeStudentStatus = changeStudentStatus;

window.editCourse = editCourse;
window.deleteCourse = deleteCourse;

window.editClass = editClass;
window.deleteClass = deleteClass;

window.showScheduleForm = showScheduleForm;
window.toggleScheduleType = toggleScheduleType;
window.saveSchedule = saveSchedule;
window.deleteSchedule = deleteSchedule;

window.showClassStudents = showClassStudents;
window.addStudentToClass = addStudentToClass;
window.removeStudentFromClass = removeStudentFromClass;
