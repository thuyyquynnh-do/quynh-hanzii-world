
/* =====================================================
   QUYNH HANZII WORLD
   Full Authentication + Teacher Admin Dashboard
===================================================== */

// 1. SUPABASE CONFIGURATION
const SUPABASE_URL = "https://auhbjqdvfmyjllqqnmbf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

// 2. INITIALIZE SUPABASE
let supabaseClient = null;

if (window.supabase) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}

let currentProfile = null;
let allStudents = [];
let currentStudentFilter = "pending";
let activeDashboardPage = "overview";

// 3. PAGE ELEMENTS
const modal = document.getElementById("loginModal");
const authPanel = document.getElementById("authPanel");
const modalMessage = document.getElementById("modalMessage");
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

// 4. INITIALIZE PAGE
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("currentYear");
  if (year) year.textContent = new Date().getFullYear();

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      mainNav.classList.toggle("open");
    });
  }

  checkExistingSession();
});

// 5. MODAL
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
  if (event.target === modal) closeModal();
}

function showMessage(message) {
  if (modalMessage) modalMessage.textContent = message;
}

function isConfigured() {
  return Boolean(supabaseClient && SUPABASE_PUBLISHABLE_KEY);
}

// 6. STUDENT OPTIONS
function showStudentOptions() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>Khu vực học sinh</h3>

      <button class="auth-submit" onclick="showStudentLogin()">
        Đăng nhập học sinh
      </button>

      <button class="auth-submit" onclick="showStudentRegister()">
        Đăng ký tài khoản mới
      </button>

      <button class="auth-back" onclick="resetAuthPanel()">
        ← Quay lại
      </button>
    </div>
  `;

  showMessage("");
}

// 7. STUDENT LOGIN FORM
function showStudentLogin() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="studentLoginForm">
      <h3>Đăng nhập học sinh</h3>

      <label>Email
        <input type="email" name="email" required
          placeholder="Nhập email">
      </label>

      <label>Mật khẩu
        <input type="password" name="password" required
          placeholder="Nhập mật khẩu">
      </label>

      <button class="auth-submit" type="submit">
        Đăng nhập
      </button>

      <div class="auth-switch">
        Chưa có tài khoản?
        <button type="button" onclick="showStudentRegister()">
          Đăng ký ngay
        </button>
      </div>

      <button class="auth-back" type="button"
        onclick="showStudentOptions()">← Quay lại</button>
    </form>
  `;

  document.getElementById("studentLoginForm")
    .addEventListener("submit", handleStudentLogin);
}

// 8. STUDENT REGISTER FORM
function showStudentRegister() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="studentRegisterForm">
      <h3>Đăng ký học sinh</h3>

      <label>Họ và tên
        <input type="text" name="full_name" required
          placeholder="Nhập họ và tên">
      </label>

      <label>Email
        <input type="email" name="email" required
          placeholder="Nhập email">
      </label>

      <label>Mật khẩu
        <input type="password" name="password"
          minlength="8" required placeholder="Ít nhất 8 ký tự">
      </label>

      <label>Xác nhận mật khẩu
        <input type="password" name="confirm_password"
          required placeholder="Nhập lại mật khẩu">
      </label>

      <button class="auth-submit" type="submit">
        Tạo tài khoản học sinh
      </button>

      <div class="auth-switch">
        Đã có tài khoản?
        <button type="button" onclick="showStudentLogin()">
          Đăng nhập
        </button>
      </div>

      <button class="auth-back" type="button"
        onclick="showStudentOptions()">← Quay lại</button>
    </form>
  `;

  document.getElementById("studentRegisterForm")
    .addEventListener("submit", handleStudentRegister);
}

// 9. TEACHER LOGIN FORM
function showTeacherLogin() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="teacherLoginForm">
      <h3>Đăng nhập giáo viên</h3>

      <label>Email giáo viên
        <input type="email" name="email" required
          placeholder="Email được cấp">
      </label>

      <label>Mật khẩu
        <input type="password" name="password" required
          placeholder="Mật khẩu giáo viên">
      </label>

      <button class="auth-submit" type="submit">
        Đăng nhập giáo viên
      </button>

      <button class="auth-back" type="button"
        onclick="resetAuthPanel()">← Quay lại</button>
    </form>
  `;

  document.getElementById("teacherLoginForm")
    .addEventListener("submit", handleTeacherLogin);
}

// 10. STUDENT REGISTRATION
async function handleStudentRegister(event) {
  event.preventDefault();

  if (!isConfigured()) {
    return showMessage("Chưa kết nối được Supabase.");
  }

  const form = event.currentTarget;
  const data = new FormData(form);

  const fullName = data.get("full_name").trim();
  const email = data.get("email").trim();
  const password = data.get("password");
  const confirmPassword = data.get("confirm_password");

  if (password !== confirmPassword) {
    return showMessage("Mật khẩu xác nhận không trùng khớp.");
  }

  if (password.length < 8) {
    return showMessage("Mật khẩu cần có ít nhất 8 ký tự.");
  }

  setFormLoading(form, true);

  try {
    const { data: result, error } =
      await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName }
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

// 11. STUDENT LOGIN
async function handleStudentLogin(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = new FormData(form);

  if (!isConfigured()) return showMessage("Chưa kết nối Supabase.");

  setFormLoading(form, true);

  try {
    const { data: result, error } =
      await supabaseClient.auth.signInWithPassword({
        email: data.get("email").trim(),
        password: data.get("password")
      });

    if (error) throw error;

    await verifyUserRole(result.user, "student");
  } catch (error) {
    showMessage(getFriendlyError(error));
  } finally {
    setFormLoading(form, false);
  }
}

// 12. TEACHER LOGIN
async function handleTeacherLogin(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = new FormData(form);

  if (!isConfigured()) return showMessage("Chưa kết nối Supabase.");

  setFormLoading(form, true);

  try {
    const { data: result, error } =
      await supabaseClient.auth.signInWithPassword({
        email: data.get("email").trim(),
        password: data.get("password")
      });

    if (error) throw error;

    await verifyUserRole(result.user, "teacher");
  } catch (error) {
    showMessage(getFriendlyError(error));
  } finally {
    setFormLoading(form, false);
  }
}

// 13. VERIFY USER ROLE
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

  if (expectedRole === "student" && profile.role !== "student") {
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
    openTeacherDashboard(profile);
  }
}

// 14. PENDING STATUS
function showPendingStatus(status = "pending") {
  if (!authPanel) return;

  const rejected = status === "rejected";

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>${rejected ? "Tài khoản chưa được duyệt" : "Đăng ký thành công!"}</h3>
      <p style="color:#c9bfd9;text-align:center;">
        ${rejected
          ? "Vui lòng liên hệ giáo viên để được hỗ trợ."
          : "Tài khoản đang chờ giáo viên phê duyệt. Bạn có thể đăng nhập sau khi được duyệt."}
      </p>
      <button class="auth-submit" onclick="showStudentLogin()">
        Quay lại đăng nhập
      </button>
    </div>
  `;

  showMessage("");
}

// 15. STUDENT DASHBOARD
async function openStudentDashboard(profile) {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>Xin chào, ${escapeHTML(profile.full_name || "Học sinh")}!</h3>
      <p style="color:#c9bfd9;text-align:center;">
        Chào mừng bạn đến với QUYNH HANZII WORLD.
      </p>
      <p style="color:#7de4e8;text-align:center;">
        Khu vực học sinh đang được xây dựng.
      </p>
      <button class="auth-submit" onclick="handleLogout()">
        Đăng xuất
      </button>
    </div>
  `;

  showMessage("");
}

// 16. DASHBOARD STYLES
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

    #adminDashboard * { box-sizing:border-box; }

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

    .admin-status.pending {color:#ffdb8d;background:#574324;}
    .admin-status.approved {color:#8ce6bd;background:#194a3c;}
    .admin-status.rejected {color:#ff9eae;background:#562b3b;}

    .admin-action {
      border:0;
      padding:7px 10px;
      margin:2px;
      border-radius:7px;
      color:white;
      font-size:11px;
      cursor:pointer;
    }

    .admin-action.approve {background:#16835d;}
    .admin-action.reject {background:#a5415c;}
    .admin-action.restore {background:#67499b;}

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

    .admin-mobile-menu {display:none;}

    @media(max-width:1000px) {
      .admin-sidebar {width:220px;min-width:220px;}
      .admin-stats {grid-template-columns:repeat(2,minmax(0,1fr));}
      .admin-content {padding:22px;}
    }

    @media(max-width:700px) {
      #adminDashboard {display:block;overflow:auto;}
      .admin-sidebar {
        width:100%;
        min-width:0;
        height:auto;
        padding:12px;
        border-right:0;
        border-bottom:1px solid rgba(255,255,255,.1);
      }
      .admin-brand {padding:4px 5px 12px;}
      .admin-menu-label {padding:12px 5px 8px;}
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
      .admin-nav .nav-icon {width:auto;}
      .admin-sidebar-bottom {display:none;}
      .admin-main {height:auto;min-height:65vh;}
      .admin-topbar {padding:14px 16px;}
      .admin-content {padding:16px;}
      .admin-stats {gap:9px;}
      .admin-stat-card {padding:15px;}
      .admin-stat-card strong {font-size:23px;}
      .admin-welcome h1 {font-size:22px;}
      .admin-search {max-width:none;}
    }
  `;

  document.head.appendChild(style);
}

// 17. OPEN FULL-SCREEN TEACHER DASHBOARD
async function openTeacherDashboard(profile) {
  currentProfile = profile;

  closeModal();
  addDashboardStyles();

  document.querySelector(".site-header")?.style.setProperty("display", "none");
  document.querySelector("body > main")?.style.setProperty("display", "none");
  document.querySelector(".site-footer")?.style.setProperty("display", "none");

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
        <button data-page="overview" onclick="navigateDashboard('overview')">
          <span class="nav-icon">⌂</span> Tổng quan
        </button>

        <button data-page="students" onclick="navigateDashboard('students')">
          <span class="nav-icon">♙</span> Quản lý học sinh
        </button>

        <button data-page="classes" onclick="navigateDashboard('classes')">
          <span class="nav-icon">▤</span> Quản lý lớp học
        </button>

        <button data-page="assignments" onclick="navigateDashboard('assignments')">
          <span class="nav-icon">✎</span> Bài tập
        </button>

        <button data-page="tests" onclick="navigateDashboard('tests')">
          <span class="nav-icon">▣</span> Bài kiểm tra
        </button>

        <button data-page="materials" onclick="navigateDashboard('materials')">
          <span class="nav-icon">▧</span> Tài liệu
        </button>

        <button data-page="submissions" onclick="navigateDashboard('submissions')">
          <span class="nav-icon">✉</span> Bài nộp
        </button>

        <button data-page="settings" onclick="navigateDashboard('settings')">
          <span class="nav-icon">⚙</span> Cài đặt
        </button>
      </nav>

      <div class="admin-sidebar-bottom">
        <div class="admin-profile">
          <div class="admin-avatar">
            ${escapeHTML((profile.full_name || "G").charAt(0).toUpperCase())}
          </div>
          <div>
            <strong>${escapeHTML(profile.full_name || "Giáo viên")}</strong>
            <small>${profile.role === "admin" ? "Quản trị viên" : "Giáo viên"}</small>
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
          <button onclick="loadDashboardPage()">↻ Làm mới</button>
          <button onclick="handleLogout()">Đăng xuất ↗</button>
        </div>
      </header>

      <div class="admin-content" id="adminContent">
        <div class="admin-empty">Đang tải bảng điều khiển...</div>
      </div>

    </section>
  `;

  await navigateDashboard("overview");
}

// 18. DASHBOARD NAVIGATION
async function navigateDashboard(page) {
  activeDashboardPage = page;

  document.querySelectorAll(".admin-nav button").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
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

  const title = document.getElementById("adminPageTitle");
  if (title) title.textContent = titles[page] || "Quản trị";

  await loadDashboardPage();
}

// 19. LOAD DASHBOARD PAGE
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

  const descriptions = {
    classes: "Tạo lớp học, phân công học sinh và quản lý danh sách lớp.",
    assignments: "Tạo bài tập, thêm câu hỏi, hình ảnh và âm thanh.",
    tests: "Tạo bài kiểm tra và thiết lập thời gian làm bài.",
    materials: "Tải lên và quản lý tài liệu học tập.",
    submissions: "Theo dõi bài làm, chấm điểm và gửi nhận xét.",
    settings: "Quản lý thông tin và thiết lập hệ thống."
  };

  content.innerHTML = `
    <div class="admin-welcome">
      <div class="eyebrow">QUYNH HANZII WORLD</div>
      <h1>${titlesForPage(activeDashboardPage)}</h1>
      <p>${descriptions[activeDashboardPage] || ""}</p>
    </div>

    <div class="admin-panel">
      <h3>Chức năng đang được xây dựng</h3>
      <p class="admin-muted">
        Khu vực này sẽ được triển khai ở giai đoạn tiếp theo.
        Dữ liệu và chức năng sẽ được kết nối trực tiếp với Supabase.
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

// 20. OVERVIEW
async function renderOverview() {
  const content = document.getElementById("adminContent");
  if (!content) return;

  content.innerHTML = `
    <div class="admin-welcome">
      <div class="eyebrow">WELCOME BACK</div>
      <h1>Xin chào, ${escapeHTML(currentProfile?.full_name || "Giáo viên")} ✨</h1>
      <p>Chào mừng bạn đến với trung tâm quản trị QUYNH HANZII WORLD.</p>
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
        Theo dõi tài khoản mới đăng ký và phê duyệt quyền truy cập học tập.
      </p>
      <br>
      <button class="admin-tabs active"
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
        Quyền truy cập: ${currentProfile?.role === "admin" ? "Quản trị viên" : "Giáo viên"}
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
    setText("overviewPending",
      students.filter(s => s.approval_status === "pending").length);
    setText("overviewApproved",
      students.filter(s => s.approval_status === "approved").length);
    setText("overviewRejected",
      students.filter(s => s.approval_status === "rejected").length);

  } catch (error) {
    setText("overviewTotal", "!");
    setText("overviewPending", "!");
    setText("overviewApproved", "!");
    setText("overviewRejected", "!");
  }
}

// 21. STUDENT MANAGEMENT PAGE
async function renderStudentManagement() {
  const content = document.getElementById("adminContent");
  if (!content) return;

  content.innerHTML = `
    <div class="admin-welcome">
      <div class="eyebrow">STUDENT MANAGEMENT</div>
      <h1>Quản lý học sinh</h1>
      <p>Duyệt tài khoản và quản lý danh sách học sinh của bạn.</p>
    </div>

    <div class="admin-notice">
      ✦ Học sinh đăng ký mới sẽ ở trạng thái chờ duyệt cho đến khi giáo viên phê duyệt.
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
      <p class="admin-muted">Tìm kiếm và quản lý trạng thái học sinh.</p>

      <div class="admin-toolbar">
        <input class="admin-search" id="studentSearch"
          type="search" placeholder="Tìm theo tên hoặc email...">

        <div class="admin-tabs">
          <button data-filter="pending"
            onclick="filterStudents('pending')">Chờ duyệt</button>
          <button data-filter="approved"
            onclick="filterStudents('approved')">Đã duyệt</button>
          <button data-filter="rejected"
            onclick="filterStudents('rejected')">Đã từ chối</button>
          <button data-filter="all"
            onclick="filterStudents('all')">Tất cả</button>
        </div>
      </div>

      <div class="admin-table-wrap" id="studentTable">
        <div class="admin-empty">Đang tải danh sách học sinh...</div>
      </div>
    </div>
  `;

  document.getElementById("studentSearch")
    .addEventListener("input", renderStudentTable);

  currentStudentFilter = "pending";
  await loadStudents();
}

// 22. LOAD STUDENTS
async function loadStudents() {
  const table = document.getElementById("studentTable");
  if (!table || !currentProfile) return;

  table.innerHTML = `<div class="admin-empty">Đang tải dữ liệu...</div>`;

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
        ${escapeHTML(error.message)}
      </div>
    `;
  }
}

// 23. UPDATE STUDENT COUNTS
function updateStudentCounts() {
  const count = status =>
    allStudents.filter(s => s.approval_status === status).length;

  setText("studentTotal", allStudents.length);
  setText("studentPending", count("pending"));
  setText("studentApproved", count("approved"));
  setText("studentRejected", count("rejected"));
}

// 24. FILTER STUDENTS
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

// 25. RENDER STUDENT TABLE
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
            <td>${escapeHTML(student.full_name || "Chưa có tên")}</td>
            <td>${escapeHTML(student.email || "")}</td>
            <td>${formatDate(student.created_at)}</td>
            <td>
              <span class="admin-status ${student.approval_status}">
                ${statusLabel(student.approval_status)}
              </span>
            </td>
            <td>${studentActions(student)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

// 26. STUDENT ACTION BUTTONS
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

// 27. CHANGE STUDENT STATUS
async function changeStudentStatus(studentId, newStatus) {
  if (!currentProfile ||
      !["teacher", "admin"].includes(currentProfile.role)) {
    alert("Bạn không có quyền thực hiện thao tác này.");
    return;
  }

  const student = allStudents.find(s => s.id === studentId);
  if (!student) return;

  const action = newStatus === "approved" ? "duyệt" : "từ chối";

  if (!confirm(`Bạn có chắc chắn muốn ${action} tài khoản này?`)) {
    return;
  }

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .update({ approval_status: newStatus })
      .eq("id", studentId)
      .eq("role", "student")
      .select("id, approval_status")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error(
        "Không cập nhật được. Quyền RLS của bảng profiles có thể chưa cho phép thao tác này."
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

// 28. EXISTING SESSION
async function checkExistingSession() {
  if (!isConfigured()) return;

  try {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error || !data.session) return;

    const user = data.session.user;

    const { data: profile, error: profileError } =
      await supabaseClient
        .from("profiles")
        .select("id, full_name, email, role, approval_status")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError || !profile) return;

    if (profile.approval_status !== "approved") return;

    currentProfile = profile;

    if (profile.role === "student") {
      openModal();
      await openStudentDashboard(profile);
    } else if (["teacher", "admin"].includes(profile.role)) {
      await openTeacherDashboard(profile);
    }

  } catch (error) {
    console.error("Session check:", error);
  }
}

// 29. LOGOUT
async function handleLogout() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Không thể đăng xuất. Vui lòng thử lại.");
    return;
  }

  currentProfile = null;
  allStudents = [];

  document.getElementById("adminDashboard")?.remove();

  document.querySelector(".site-header")?.style.removeProperty("display");
  document.querySelector("body > main")?.style.removeProperty("display");
  document.querySelector(".site-footer")?.style.removeProperty("display");

  document.querySelectorAll(".page-glow").forEach(element => {
    element.style.removeProperty("display");
  });

  document.body.style.overflow = "";

  if (authPanel) authPanel.innerHTML = "";
  showMessage("Bạn đã đăng xuất.");
  openModal();
  showStudentOptions();
}

// 30. RESET AUTH PANEL
function resetAuthPanel() {
  if (authPanel) authPanel.innerHTML = "";
  showMessage("");
}

// 31. LOADING
function setFormLoading(form, loading) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;

  if (!button.dataset.originalText) {
    button.dataset.originalText = button.textContent;
  }

  button.disabled = loading;
  button.textContent = loading
    ? "Đang xử lý..."
    : button.dataset.originalText;
}

// 32. STATUS LABEL
function statusLabel(status) {
  const labels = {
    pending: "Chờ duyệt",
    approved: "Đã duyệt",
    rejected: "Đã từ chối"
  };

  return labels[status] || status;
}

// 33. FORMAT DATE
function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
}

// 34. SET TEXT
function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

// 35. FRIENDLY ERRORS
function getFriendlyError(error) {
  const message = error?.message || "";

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

  return message || "Đã xảy ra lỗi. Vui lòng thử lại.";
}

// 36. SAFE HTML
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// 37. EXPOSE FUNCTIONS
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
