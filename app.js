
/* =====================================================
   QUYNH HANZII WORLD
   Authentication & Supabase connection
===================================================== */

// 1. SUPABASE CONFIGURATION
const SUPABASE_URL = "https://auhbjqdvfmyjllqqnmbf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

// 2. INITIALIZE SUPABASE
let supabaseClient = null;

if (
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("DAN_PROJECT")
) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}

// 3. ELEMENTS
const modal = document.getElementById("loginModal");
const authPanel = document.getElementById("authPanel");
const modalMessage = document.getElementById("modalMessage");
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

// 4. INITIALIZE PAGE
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("currentYear");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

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
  if (event.target === modal) {
    closeModal();
  }
}

// 6. SUPABASE CONNECTION CHECK
function showConnectionError() {
  if (modalMessage) {
    modalMessage.textContent =
      "Chưa cấu hình kết nối Supabase. Vui lòng kiểm tra app.js.";
  }
}

function isConfigured() {
  return Boolean(
    supabaseClient &&
    SUPABASE_PUBLISHABLE_KEY &&
    !SUPABASE_PUBLISHABLE_KEY.includes("DAN_PUBLISHABLE")
  );
}

// 7. STUDENT OPTIONS
function showStudentOptions() {
  if (!authPanel) return;

  if (modalMessage) modalMessage.textContent = "";

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>Khu vực học sinh</h3>

      <button class="auth-submit" type="button"
        onclick="showStudentLogin()">
        Đăng nhập học sinh
      </button>

      <button class="auth-submit" type="button"
        onclick="showStudentRegister()">
        Đăng ký tài khoản mới
      </button>

      <button class="auth-back" type="button"
        onclick="resetAuthPanel()">
        ← Quay lại
      </button>
    </div>
  `;
}

// 8. STUDENT LOGIN FORM
function showStudentLogin() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="studentLoginForm">
      <h3>Đăng nhập học sinh</h3>

      <label>
        Email
        <input type="email" name="email"
          placeholder="Nhập email của bạn" required>
      </label>

      <label>
        Mật khẩu
        <input type="password" name="password"
          placeholder="Nhập mật khẩu" required>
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
        onclick="showStudentOptions()">
        ← Quay lại
      </button>
    </form>
  `;

  document.getElementById("studentLoginForm")
    .addEventListener("submit", handleStudentLogin);
}

// 9. STUDENT REGISTER FORM
function showStudentRegister() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="studentRegisterForm">
      <h3>Đăng ký học sinh</h3>

      <label>
        Họ và tên
        <input type="text" name="full_name"
          placeholder="Nhập họ và tên" required>
      </label>

      <label>
        Email
        <input type="email" name="email"
          placeholder="Nhập email" required>
      </label>

      <label>
        Mật khẩu
        <input type="password" name="password"
          placeholder="Ít nhất 8 ký tự"
          minlength="8" required>
      </label>

      <label>
        Xác nhận mật khẩu
        <input type="password" name="confirm_password"
          placeholder="Nhập lại mật khẩu" required>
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
        onclick="showStudentOptions()">
        ← Quay lại
      </button>
    </form>
  `;

  document.getElementById("studentRegisterForm")
    .addEventListener("submit", handleStudentRegister);
}

// 10. TEACHER LOGIN
function showTeacherLogin() {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <form class="auth-form" id="teacherLoginForm">
      <h3>Đăng nhập giáo viên</h3>

      <label>
        Email giáo viên
        <input type="email" name="email"
          placeholder="Email được cấp" required>
      </label>

      <label>
        Mật khẩu
        <input type="password" name="password"
          placeholder="Mật khẩu giáo viên" required>
      </label>

      <button class="auth-submit" type="submit">
        Đăng nhập giáo viên
      </button>

      <button class="auth-back" type="button"
        onclick="resetAuthPanel()">
        ← Quay lại
      </button>
    </form>
  `;

  document.getElementById("teacherLoginForm")
    .addEventListener("submit", handleTeacherLogin);
}

// 11. REGISTER STUDENT
async function handleStudentRegister(event) {
  event.preventDefault();

  if (!isConfigured()) {
    showConnectionError();
    return;
  }

  const form = event.currentTarget;
  const data = new FormData(form);

  const fullName = data.get("full_name").trim();
  const email = data.get("email").trim();
  const password = data.get("password");
  const confirmPassword = data.get("confirm_password");

  if (password !== confirmPassword) {
    showMessage("Mật khẩu xác nhận không trùng khớp.");
    return;
  }

  if (password.length < 8) {
    showMessage("Mật khẩu cần có ít nhất 8 ký tự.");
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
      await showPendingStatus();
    } else {
      showMessage(
        "Đăng ký thành công! Hãy kiểm tra email để xác nhận tài khoản trước khi đăng nhập."
      );
    }
  } catch (error) {
    showMessage(getFriendlyError(error));
  } finally {
    setFormLoading(form, false);
  }
}

// 12. STUDENT LOGIN
async function handleStudentLogin(event) {
  event.preventDefault();

  if (!isConfigured()) {
    showConnectionError();
    return;
  }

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

// 13. TEACHER LOGIN
async function handleTeacherLogin(event) {
  event.preventDefault();

  if (!isConfigured()) {
    showConnectionError();
    return;
  }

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

// 14. VERIFY ACCOUNT ROLE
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

  if (expectedRole === "student") {
    if (profile.role !== "student") {
      await supabaseClient.auth.signOut();
      throw new Error("Tài khoản này không thuộc khu vực học sinh.");
    }

    if (profile.approval_status !== "approved") {
      await supabaseClient.auth.signOut();
      await showPendingStatus(profile.approval_status);
      return;
    }

    await openStudentDashboard(profile);
    return;
  }

  if (expectedRole === "teacher") {
    if (!["teacher", "admin"].includes(profile.role)) {
      await supabaseClient.auth.signOut();
      throw new Error("Tài khoản không có quyền truy cập giáo viên.");
    }

    if (profile.approval_status !== "approved") {
      await supabaseClient.auth.signOut();
      throw new Error("Tài khoản giáo viên chưa được kích hoạt.");
    }

    await openTeacherDashboard(profile);
  }
}

// 15. PENDING ACCOUNT
async function showPendingStatus(status = "pending") {
  if (status === "rejected") {
    showMessage(
      "Tài khoản chưa được chấp thuận. Vui lòng liên hệ giáo viên."
    );
    return;
  }

  if (modalMessage) {
    modalMessage.textContent =
      "Tài khoản đang chờ giáo viên phê duyệt. Bạn sẽ có thể đăng nhập sau khi được duyệt.";
  }

  if (authPanel) {
    authPanel.innerHTML = `
      <div class="auth-form">
        <h3>Đăng ký thành công!</h3>
        <p style="color:#c9bfd9;text-align:center;font-size:13px;">
          Tài khoản của bạn đang chờ giáo viên phê duyệt.
          Vui lòng quay lại đăng nhập sau khi được duyệt.
        </p>
        <button class="auth-submit" onclick="showStudentLogin()">
          Quay lại đăng nhập
        </button>
      </div>
    `;
  }
}

// 16. STUDENT DASHBOARD PLACEHOLDER
async function openStudentDashboard(profile) {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>Xin chào, ${escapeHTML(profile.full_name || "Học sinh")}!</h3>
      <p style="color:#c9bfd9;text-align:center;font-size:13px;">
        Bạn đã đăng nhập thành công vào QUYNH HANZII WORLD.
      </p>
      <p style="color:#7de4e8;text-align:center;font-size:12px;">
        Khu vực học sinh đang được xây dựng.
      </p>
      <button class="auth-submit" onclick="handleLogout()">
        Đăng xuất
      </button>
    </div>
  `;

  if (modalMessage) modalMessage.textContent = "";
}

// 17. TEACHER DASHBOARD PLACEHOLDER
async function openTeacherDashboard(profile) {
  if (!authPanel) return;

  authPanel.innerHTML = `
    <div class="auth-form">
      <h3>Xin chào, ${escapeHTML(profile.full_name || "Giáo viên")}!</h3>
      <p style="color:#c9bfd9;text-align:center;font-size:13px;">
        Đăng nhập khu vực giáo viên thành công.
      </p>
      <p style="color:#7de4e8;text-align:center;font-size:12px;">
        Bảng điều khiển giáo viên đang được xây dựng.
      </p>
      <button class="auth-submit" onclick="handleLogout()">
        Đăng xuất
      </button>
    </div>
  `;

  if (modalMessage) modalMessage.textContent = "";
}

// 18. CHECK EXISTING SESSION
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
    ) {
      return;
    }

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

// 19. LOGOUT
async function handleLogout() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showMessage("Không thể đăng xuất. Vui lòng thử lại.");
    return;
  }

  if (authPanel) authPanel.innerHTML = "";
  if (modalMessage) modalMessage.textContent = "Bạn đã đăng xuất.";

  showStudentOptions();
}

// 20. RESET AUTH PANEL
function resetAuthPanel() {
  if (authPanel) authPanel.innerHTML = "";
  if (modalMessage) modalMessage.textContent = "";
}

// 21. MESSAGE
function showMessage(message) {
  if (modalMessage) {
    modalMessage.textContent = message;
  }
}

// 22. LOADING STATE
function setFormLoading(form, loading) {
  const button = form.querySelector('button[type="submit"]');

  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "Đang xử lý..." : button.dataset.originalText || button.textContent;

  if (!button.dataset.originalText) {
    button.dataset.originalText = button.textContent;
  }
}

// 23. FRIENDLY ERROR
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

  return message || "Đã xảy ra lỗi. Vui lòng thử lại.";
}

// 24. SAFE HTML OUTPUT
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// 25. EXPOSE FUNCTIONS FOR HTML
window.openModal = openModal;
window.closeModal = closeModal;
window.closeModalOutside = closeModalOutside;
window.showStudentOptions = showStudentOptions;
window.showStudentLogin = showStudentLogin;
window.showStudentRegister = showStudentRegister;
window.showTeacherLogin = showTeacherLogin;
window.handleLogout = handleLogout;
window.resetAuthPanel = resetAuthPanel;
