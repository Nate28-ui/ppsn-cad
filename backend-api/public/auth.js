// Simple helper to call JSON APIs
async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = data?.error || `Request failed with ${res.status}`;
    throw new Error(message);
  }

  return data;
}

const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const loginError = document.getElementById("login-error");
const registerError = document.getElementById("register-error");
const statusMessage = document.getElementById("status-message");
const loginSubmit = document.getElementById("login-submit");
const registerSubmit = document.getElementById("register-submit");

// Toggle between login and register
function showLogin() {
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  loginForm.style.display = "block";
  registerForm.style.display = "none";
  loginError.textContent = "";
  registerError.textContent = "";
  statusMessage.textContent = "";
}

function showRegister() {
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  loginForm.style.display = "none";
  registerForm.style.display = "block";
  loginError.textContent = "";
  registerError.textContent = "";
  statusMessage.textContent = "";
}

tabLogin.addEventListener("click", showLogin);
tabRegister.addEventListener("click", showRegister);

// After successful auth, we’ll redirect to a department-selection page
function handleAuthSuccess(data) {
  const { token } = data;
  if (!token) {
    statusMessage.textContent = "Logged in, but no token received.";
    return;
  }

  // Store token for later requests
  localStorage.setItem("ppsn_token", token);
  statusMessage.textContent = "Authenticated. Loading departments…";

  // For now, just go to a placeholder page we’ll build later
  window.location.href = "/departments.html";
}

// Login submit
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  statusMessage.textContent = "";
  loginSubmit.disabled = true;

  const email = (document.getElementById("login-email")).value.trim();
  const password = (document.getElementById("login-password")).value;

  try {
    const data = await apiRequest("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    handleAuthSuccess(data);
  } catch (err) {
    loginError.textContent = err.message || "Failed to log in.";
  } finally {
    loginSubmit.disabled = false;
  }
});

// Register submit
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  registerError.textContent = "";
  statusMessage.textContent = "";
  registerSubmit.disabled = true;

  const displayName = (document.getElementById("register-display-name")).value.trim();
  const email = (document.getElementById("register-email")).value.trim();
  const password = (document.getElementById("register-password")).value;

  if (!displayName || !email || !password) {
    registerError.textContent = "All fields are required.";
    registerSubmit.disabled = false;
    return;
  }

  try {
    const data = await apiRequest("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ displayName, email, password }),
    });
    handleAuthSuccess(data);
  } catch (err) {
    registerError.textContent = err.message || "Failed to create account.";
  } finally {
    registerSubmit.disabled = false;
  }
});

// Password visibility toggles
(function () {
  const toggles = document.querySelectorAll('.password-toggle');
  toggles.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      btn.textContent = isPassword ? 'Hide' : 'Show';
    });
  });
})();