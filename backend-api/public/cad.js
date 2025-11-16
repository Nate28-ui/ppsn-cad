// Small helper for API calls with auth token
async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("ppsn_token");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // ignore JSON parse errors
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed with ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return data;
}

// Basic guards
function requireToken() {
  const token = localStorage.getItem("ppsn_token");
  if (!token) {
    window.location.href = "/auth.html";
    return null;
  }
  return token;
}

function requireDepartment() {
  const raw = localStorage.getItem("ppsn_department");
  if (!raw) {
    window.location.href = "/departments.html";
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    window.location.href = "/departments.html";
    return null;
  }
}

// DOM references
const chipUserEl = document.getElementById("chip-user");
const chipDeptEl = document.getElementById("chip-dept");
const sessionUserEl = document.getElementById("session-user");
const sessionDeptEl = document.getElementById("session-dept");
const sessionRoleEl = document.getElementById("session-role");
const unitStatusLabelEl = document.getElementById("unit-status-label");
const unitStatusCodeEl = document.getElementById("unit-status-code");
const changeDeptBtn = document.getElementById("change-dept");
const logoutBtn = document.getElementById("logout");

// Simple mapping so PSP looks different from CIV, etc.
function getDefaultStatusForDept(code) {
  switch (code) {
    case "PSP":
    case "ACSO":
    case "PPD":
      return { label: "AVAILABLE", code: "10-8" };
    case "PBF":
      return { label: "IN QUARTERS", code: "10-19" };
    case "CIV":
    default:
      return { label: "CIVILIAN", code: "—" };
  }
}

async function initDashboard() {
  // Guard checks
  if (!requireToken()) return;
  const dept = requireDepartment();
  if (!dept) return;

  // Fill department info immediately from localStorage
  const deptLabel = `${dept.name} (${dept.code})`;
  chipDeptEl.textContent = `${dept.code} • ${dept.role}`.toUpperCase();
  sessionDeptEl.textContent = deptLabel;
  sessionRoleEl.textContent = dept.role;

  const defaultStatus = getDefaultStatusForDept(dept.code);
  unitStatusLabelEl.textContent = defaultStatus.label;
  unitStatusCodeEl.textContent = `(${defaultStatus.code})`;

  // Load user profile from backend to get accurate name
  try {
    const me = await apiRequest("/api/v1/auth/me", { method: "GET" });

    const displayName = me.displayName || me.email || "Unknown user";
    chipUserEl.textContent = displayName;
    sessionUserEl.textContent = displayName;

    // If backend also returns departments / roles, you could
    // cross-check here that localStorage still matches auth.
  } catch (err) {
    console.error("Failed to load profile:", err);
    if (err.status === 401) {
      localStorage.removeItem("ppsn_token");
      localStorage.removeItem("ppsn_department");
      window.location.href = "/auth.html";
    } else {
      chipUserEl.textContent = "Error loading user";
      sessionUserEl.textContent = "Error loading user";
    }
  }
}

// Navigation actions
if (changeDeptBtn) {
  changeDeptBtn.addEventListener("click", () => {
    // Keep token, forget active department
    localStorage.removeItem("ppsn_department");
    window.location.href = "/departments.html";
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("ppsn_token");
    localStorage.removeItem("ppsn_department");
    window.location.href = "/auth.html";
  });
}

// Start it up
initDashboard();