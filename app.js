
/* =====================================================
   QUYNH HANZII WORLD
   Authentication + Student Management
===================================================== */

// 1. SUPABASE CONFIGURATION
const SUPABASE_URL = "https://auhbjqdvfmyjllqqnmbf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

// 2. INITIALIZE SUPABASE
let supabaseClient = null;

if (window.supabase && SUPABASE_URL.startsWith("https://")) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}

// 3. PAGE ELEMENTS
const modal = document.getElementById("loginModal");
const authPanel = document.getElementById("authPanel");
const modalMessage = document.getElementById("modalMessage");
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

let currentProfile = null;
let currentStudentFilter = "pending";
let allStudents = [];

// 4. INITIALIZE
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("currentYear");

  if (year) year.textContent = new Date().getFullYear();

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      mainNav.classList.toggle("open");
    });

    mainNav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("open");
      });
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
  if (modalMessage) modalMessage.textContent = "";
}

function closeModal() {
  if (!modal) return;

  modal.classList.remove("active");
  document.body.style.overflow = "";
}

function closeModalOutside(event) {
  if (event.target === modal) closeModal();
}

function isConfigured() {
  return Boolean(supabaseClient && SUPABASE_PUBLISHABLE_KEY);
}

function showConnectionError() {
  showMessage("Chưa kết nối được Supabase. Vui lòng kiểm tra cấu hình.");
}

// 6. STUDENT OPTIONS
function showStudentOptions() {
  if (!authPanel) return;

  currentProfile = null;
  showMessage("");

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
}

// 7. STUDENT LOGIN
function showStudentLogin() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="studentLoginForm">
      <h3>Đăng nhập học sinh</h3>

      <label>Email
        <input type="email" name="email" required
          placeholder="Nhập email của bạn">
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

// 8. STUDENT REGISTER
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

// 9. TEACHER LOGIN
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

// 10. REGISTER STUDENT
async function handleStudentRegister(event) {
  event.preventDefault();

  if (!isConfigured()) return showConnectionError();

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

    showPendingStatus("pending");
  } catch (error) {
    showMessage(getFriendlyError(error));
  } finally {
    setFormLoading(form, false);
  }
}

// 11. STUDENT LOGIN
async function handleStudentLogin(event) {
  event.preventDefault();

  if (!isConfigured()) return showConnectionError();

  const form = event.currentTarget;
  const data = new FormData(form);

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

  if (!isConfigured()) return showConnectionError();

  const form = event.currentTarget;
  const data = new FormData(form);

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

// 13. VERIFY ROLE
async function verifyUserRole(user, expectedRole) {
  const { data: profile, error } = await supabaseClient
    .from("profiles")
    .select("id, full_name, email, role, approval_status")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error("Không thể kiểm tra hồ sơ tài khoản.");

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
    throw new Error("Tài khoản này không thuộc khu vực học sinh.");
  }

  if (
    expectedRole === "teacher" &&
    !["teacher", "admin"].includes(profile.role)
  ) {
    await supabaseClient.auth.signOut();
    throw new Error("Tài khoản không có quyền truy cập giáo viên.");
  }

  currentProfile = profile;

  if (profile.role === "student") {
    await openStudentDashboard(profile);
  } else {
    await openTeacherDashboard(profile);
  }
}

// 14. PENDING STATUS
function showPendingStatus(status = "pending") {
  if (!authPanel) return;

  const rejected = status === "rejected";

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>${rejected ? "Tài khoản chưa được duyệt" : "Đăng ký thành công!"}</h3>
      <p style="color:#c9bfd9;text-align:center;font-size:14px;">
        ${rejected
          ? "Vui lòng liên hệ giáo viên để được hỗ trợ."
          : "Tài khoản của bạn đang chờ giáo viên phê duyệt. Bạn có thể đăng nhập sau khi được duyệt."}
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
        Khu vực học sinh sẽ được phát triển ở giai đoạn tiếp theo.
      </p>
      <button class="auth-submit" onclick="handleLogout()">
        Đăng xuất
      </button>
    </div>
  `;

  showMessage("");
}

// 16. TEACHER DASHBOARD
async function openTeacherDashboard(profile) {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <div class="auth-form" style="max-width:100%;text-align:left;">
      <h3 style="text-align:center;">
        QUYNH HANZII WORLD
      </h3>

      <p style="text-align:center;color:#c9bfd9;">
        Xin chào, ${escapeHTML(profile.full_name || "Giáo viên")}
      </p>

      <h3 style="text-align:center;color:#f5d68a;">
        Quản lý học sinh
      </h3>

      <div id="studentStats"
        style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:16px 0;">
        <div class="student-stat">
          <strong id="countPending">...</strong>
          <span>Chờ duyệt</span>
        </div>
        <div class="student-stat">
          <strong id="countApproved">...</strong>
          <span>Đã duyệt</span>
        </div>
        <div class="student-stat">
          <strong id="countRejected">...</strong>
          <span>Từ chối</span>
        </div>
      </div>

      <input id="studentSearch" type="search"
        placeholder="Tìm theo tên hoặc email..."
        style="width:100%;padding:12px;border-radius:10px;margin:10px 0;">

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0;">
        <button class="student-tab" onclick="filterStudents('pending')">
          Chờ duyệt
        </button>
        <button class="student-tab" onclick="filterStudents('approved')">
          Đã duyệt
        </button>
        <button class="student-tab" onclick="filterStudents('rejected')">
          Đã từ chối
        </button>
      </div>

      <div id="studentList">
        <p style="text-align:center;">Đang tải danh sách...</p>
      </div>

      <button class="auth-submit" onclick="loadStudents()">
        ↻ Làm mới danh sách
      </button>

      <button class="auth-back" onclick="handleLogout()">
        Đăng xuất
      </button>
    </div>

    <style>
      .student-stat {
        background:rgba(255,255,255,.08);
        border:1px solid rgba(255,255,255,.14);
        border-radius:12px;
        padding:12px 5px;
        text-align:center;
      }
      .student-stat strong {
        display:block;
        color:#f5d68a;
        font-size:23px;
      }
      .student-stat span {
        color:#d5cce4;
        font-size:11px;
      }
      .student-tab {
        flex:1;
        min-width:85px;
        padding:9px 5px;
        border:1px solid #8b6fc1;
        border-radius:9px;
        background:#30204c;
        color:white;
        cursor:pointer;
      }
      .student-card {
        background:rgba(255,255,255,.07);
        border:1px solid rgba(255,255,255,.13);
        border-radius:12px;
        padding:12px;
        margin:9px 0;
        overflow-wrap:anywhere;
      }
      .student-card p {
        color:#d8cfe6;
        font-size:12px;
        margin:6px 0;
      }
      .student-action {
        border:0;
        border-radius:8px;
        padding:8px 12px;
        margin:5px 4px 0 0;
        cursor:pointer;
        color:white;
      }
      .student-approve {background:#16845c;}
      .student-reject {background:#a83f58;}
      .student-restore {background:#6650a5;}
      .student-action:disabled {opacity:.5;cursor:wait;}
    </style>
  `;

  const search = document.getElementById("studentSearch");
  search.addEventListener("input", renderStudents);

  showMessage("");
  await loadStudents();
}

// 17. LOAD STUDENTS
async function loadStudents() {
  const list = document.getElementById("studentList");
  if (!list || !currentProfile) return;

  list.innerHTML = `<p style="text-align:center;">Đang tải dữ liệu...</p>`;

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("id, full_name, email, role, approval_status, created_at")
      .eq("role", "student")
      .order("created_at", { ascending: false });

    if (error) throw error;

    allStudents = data || [];

    updateStudentCounts();
    renderStudents();
  } catch (error) {
    list.innerHTML = `
      <p style="color:#ff9ba9;text-align:center;">
        Không tải được danh sách học sinh.
      </p>
      <p style="color:#c9bfd9;font-size:12px;">
        ${escapeHTML(error.message)}
      </p>
    `;
  }
}

// 18. UPDATE COUNTS
function updateStudentCounts() {
  const count = status =>
    allStudents.filter(student => student.approval_status === status).length;

  const pending = document.getElementById("countPending");
  const approved = document.getElementById("countApproved");
  const rejected = document.getElementById("countRejected");

  if (pending) pending.textContent = count("pending");
  if (approved) approved.textContent = count("approved");
  if (rejected) rejected.textContent = count("rejected");
}

// 19. FILTER STUDENTS
function filterStudents(status) {
  currentStudentFilter = status;
  renderStudents();
}

// 20. RENDER STUDENT LIST
function renderStudents() {
  const list = document.getElementById("studentList");
  const search = document.getElementById("studentSearch");

  if (!list) return;

  const keyword = (search?.value || "").trim().toLowerCase();

  const students = allStudents.filter(student => {
    const matchesStatus =
      student.approval_status === currentStudentFilter;

    const matchesKeyword =
      (student.full_name || "").toLowerCase().includes(keyword) ||
      (student.email || "").toLowerCase().includes(keyword);

    return matchesStatus && matchesKeyword;
  });

  if (!students.length) {
    list.innerHTML = `
      <p style="text-align:center;color:#c9bfd9;padding:20px;">
        Không có học sinh trong danh sách này.
      </p>
    `;
    return;
  }

  list.innerHTML = students.map(student => {
    let actions = "";

    if (student.approval_status === "pending") {
      actions = `
        <button class="student-action student-approve"
          onclick="changeStudentStatus('${student.id}','approved')">
          ✓ Duyệt
        </button>
        <button class="student-action student-reject"
          onclick="changeStudentStatus('${student.id}','rejected')">
          ✕ Từ chối
        </button>
      `;
    } else if (student.approval_status === "rejected") {
      actions = `
        <button class="student-action student-restore"
          onclick="changeStudentStatus('${student.id}','approved')">
          Khôi phục và duyệt
        </button>
      `;
    } else {
      actions = `
        <button class="student-action student-reject"
          onclick="changeStudentStatus('${student.id}','rejected')">
          Thu hồi phê duyệt
        </button>
      `;
    }

    return `
      <div class="student-card">
        <strong style="color:#f5d68a;">
          ${escapeHTML(student.full_name || "Chưa có tên")}
        </strong>
        <p>Email: ${escapeHTML(student.email || "")}</p>
        <p>Ngày tạo: ${formatDate(student.created_at)}</p>
        <p>Trạng thái: ${statusLabel(student.approval_status)}</p>
        <div>${actions}</div>
      </div>
    `;
  }).join("");
}

// 21. CHANGE STUDENT STATUS
async function changeStudentStatus(studentId, newStatus) {
  if (!currentProfile ||
      !["teacher", "admin"].includes(currentProfile.role)) {
    return showMessage("Bạn không có quyền thực hiện thao tác này.");
  }

  const student = allStudents.find(item => item.id === studentId);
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
        "Không cập nhật được. Có thể chính sách RLS chưa cấp quyền cho giáo viên."
      );
    }

    showMessage(
      newStatus === "approved"
        ? "Đã duyệt tài khoản học sinh."
        : "Đã cập nhật trạng thái từ chối."
    );

    await loadStudents();
  } catch (error) {
    showMessage("Lỗi: " + getFriendlyError(error));
  }
}

// 22. STUDENT STATUS LABEL
function statusLabel(status) {
  const labels = {
    pending: "Đang chờ duyệt",
    approved: "Đã được duyệt",
    rejected: "Đã từ chối"
  };

  return labels[status] || status;
}

// 23. FORMAT DATE
function formatDate(value) {
  if (!value) return "Không rõ";

  return new Date(value).toLocaleDateString("vi-VN");
}

// 24. CHECK EXISTING SESSION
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

    if (
      profile.approval_status !== "approved" ||
      !["student", "teacher", "admin"].includes(profile.role)
    ) return;

    currentProfile = profile;
    openModal();

    if (profile.role === "student") {
      await openStudentDashboard(profile);
    } else {
      await openTeacherDashboard(profile);
    }
  } catch (error) {
    console.error("Session check:", error);
  }
}

// 25. LOGOUT
async function handleLogout() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showMessage("Không thể đăng xuất. Vui lòng thử lại.");
    return;
  }

  currentProfile = null;
  allStudents = [];

  if (authPanel) authPanel.innerHTML = "";
  showMessage("Bạn đã đăng xuất.");
  showStudentOptions();
}

// 26. RESET
function resetAuthPanel() {
  if (authPanel) authPanel.innerHTML = "";
  showMessage("");
}

// 27. MESSAGE
function showMessage(message) {
  if (modalMessage) modalMessage.textContent = message;
}

// 28. LOADING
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

// 29. FRIENDLY ERRORS
function getFriendlyError(error) {
  const message = error?.message || "";

  if (message.includes("Invalid login credentials")) {
    return "Email hoặc mật khẩu không chính xác.";
  }

  if (message.includes("User already registered")) {
    return "Email này đã được đăng ký.";
  }

  if (message.includes("Password should be")) {
    return "Mật khẩu chưa đáp ứng yêu cầu.";
  }

  if (message.includes("Email not confirmed")) {
    return "Bạn cần xác nhận email trước khi đăng nhập.";
  }

  if (
    message.toLowerCase().includes("permission") ||
    message.toLowerCase().includes("row-level security")
  ) {
    return "Supabase đang chặn thao tác do chính sách phân quyền RLS. Cần kiểm tra quyền truy cập bảng profiles.";
  }

  return message || "Đã xảy ra lỗi. Vui lòng thử lại.";
}

// 30. SAFE HTML
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// 31. EXPOSE FUNCTIONS
window.openModal = openModal;
window.closeModal = closeModal;
window.closeModalOutside = closeModalOutside;
window.showStudentOptions = showStudentOptions;
window.showStudentLogin = showStudentLogin;
window.showStudentRegister = showStudentRegister;
window.showTeacherLogin = showTeacherLogin;
window.handleLogout = handleLogout;
window.resetAuthPanel = resetAuthPanel;
window.filterStudents = filterStudents;
window.loadStudents = loadStudents;
window.changeStudentStatus = changeStudentStatus;
