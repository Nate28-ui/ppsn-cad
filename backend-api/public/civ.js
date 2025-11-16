// Helper for API calls with auth token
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
    const dept = JSON.parse(raw);
    if (dept.code !== "CIV") {
      // If some LEO hits civ.html, bounce them to LEO CAD
      window.location.href = "/cad.html";
      return null;
    }
    return dept;
  } catch {
    window.location.href = "/departments.html";
    return null;
  }
}

// DOM refs
const chipUserEl = document.getElementById("chip-user");
const chipDeptEl = document.getElementById("chip-dept");
const changeDeptBtn = document.getElementById("change-dept");
const logoutBtn = document.getElementById("logout");

const identityAccountEl = document.getElementById("identity-account");
const identityCharacterEl = document.getElementById("identity-character");
const identityLicenseEl = document.getElementById("identity-license");
const identityTagsEl = document.getElementById("identity-tags");

async function initCivDashboard() {
  if (!requireToken()) return;
  const dept = requireDepartment();
  if (!dept) return;

  // Set department pill from localStorage
  chipDeptEl.textContent = `${dept.code} • ${dept.role}`.toUpperCase();

  try {
    // Load account info
    const me = await apiRequest("/api/v1/auth/me", { method: "GET" });

    const displayName = me.displayName || me.email || "Unknown user";
    chipUserEl.textContent = displayName;
    identityAccountEl.textContent = displayName;

    // Placeholder license info for now
    identityLicenseEl.textContent = "Valid"; // we’ll hook real licenses later

    // Load characters from backend
    await loadCharacters();
  } catch (err) {
    console.error("Failed to load CIV dashboard:", err);
    if (err.status === 401) {
      localStorage.removeItem("ppsn_token");
      localStorage.removeItem("ppsn_department");
      window.location.href = "/auth.html";
    } else {
      chipUserEl.textContent = "Error loading user";
      identityAccountEl.textContent = "Error loading user";
      identityCharacterEl.textContent = "Error loading characters";
      identityTagsEl.textContent = "—";
    }
  }
}

async function loadCharacters() {
  try {
    const characters = await apiRequest("/api/v1/civ/characters", {
      method: "GET",
    });

    if (!Array.isArray(characters) || characters.length === 0) {
      identityCharacterEl.textContent = "No active character (create one in CAD)";
      identityTagsEl.textContent = "No characters yet";
      return;
    }

    // For now, just take the first character as "primary"
    const primary = characters[0];

    // Format DOB nicely (YYYY-MM-DD)
    let dobText = "";
    if (primary.dob) {
      // primary.dob is ISO string like "1999-06-06T06:00:00.000Z"
      const iso = String(primary.dob);
      dobText = iso.slice(0, 10); // "1999-06-06"
    }

    const name = `${primary.firstName} ${primary.lastName}`.trim();

    identityCharacterEl.textContent = dobText
      ? `${name} (DOB: ${dobText})`
      : name;

    identityTagsEl.textContent = "Has 1 character";
    if (characters.length > 1) {
      identityTagsEl.textContent = `Has ${characters.length} characters`;
    }
  } catch (err) {
    console.error("Failed to load characters:", err);
    identityCharacterEl.textContent = "Error loading characters";
    identityTagsEl.textContent = "—";
  }
}

// Navigation hooks
if (changeDeptBtn) {
  changeDeptBtn.addEventListener("click", () => {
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

// Start
initCivDashboard();