// Simple helper for JSON APIs with auth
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
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = data?.error || `Request failed with ${res.status}`;
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }

  return data;
}

const userDisplayEl = document.getElementById("user-display");
const departmentsEl = document.getElementById("departments");
const statusEl = document.getElementById("status");
const logoutBtn = document.getElementById("logout-btn");

function requireTokenOrRedirect() {
  const token = localStorage.getItem("ppsn_token");
  if (!token) {
    window.location.href = "/auth.html";
    return null;
  }
  return token;
}

function renderDepartments(departments) {
  departmentsEl.innerHTML = "";

  if (!departments || departments.length === 0) {
    statusEl.textContent = "No departments assigned. Contact a CAD administrator.";
    statusEl.className = "status error";
    return;
  }

  departments.forEach((dept) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dept-btn";

    const top = document.createElement("div");
    top.className = "dept-top";

    const name = document.createElement("div");
    name.className = "dept-name";
    name.textContent = dept.name;

    const chip = document.createElement("div");
    chip.className = "dept-chip";
    chip.textContent = `${dept.code} • ${dept.role}`;

    top.appendChild(name);
    top.appendChild(chip);

    const meta = document.createElement("div");
    meta.className = "dept-meta";
    meta.textContent = "Click to continue as this department.";

    btn.appendChild(top);
    btn.appendChild(meta);

   btn.addEventListener("click", () => {
  const selection = {
    id: dept.id,
    code: dept.code,
    name: dept.name,
    role: dept.role,
  };
  try {
    localStorage.setItem("ppsn_department", JSON.stringify(selection));
  } catch (err) {
    console.error("Failed to store department selection", err);
  }

  statusEl.textContent = `Selected ${dept.name} (${dept.code}) – role: ${dept.role}`;
  statusEl.className = "status ok";

  // New: CIV goes to its own dashboard, others go to LEO CAD
  if (dept.code === "CIV") {
    window.location.href = "/civ.html";
  } else {
    window.location.href = "/cad.html";
  }
});

    departmentsEl.appendChild(btn);
  });

  statusEl.textContent = "Choose a department to continue.";
  statusEl.className = "status ok";
}

async function loadProfileAndDepartments() {
  const token = requireTokenOrRedirect();
  if (!token) return;

  statusEl.textContent = "Loading your departments…";
  statusEl.className = "status";

  try {
    const data = await apiRequest("/api/v1/auth/me", {
      method: "GET",
    });

    const displayName = data.displayName || data.email || "Unknown user";
    userDisplayEl.textContent = displayName;

    // Expecting data.departments from backend
    renderDepartments(data.departments || []);
  } catch (err) {
    console.error(err);
    if (err.status === 401) {
      // Token invalid or expired
      localStorage.removeItem("ppsn_token");
      localStorage.removeItem("ppsn_department");
      window.location.href = "/auth.html";
      return;
    }
    statusEl.textContent = err.message || "Failed to load departments.";
    statusEl.className = "status error";
  }
}

// Logout handler
if (logoutBtn) {
  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("ppsn_token");
    localStorage.removeItem("ppsn_department");
    window.location.href = "/auth.html";
  });
}

// Kick everything off
loadProfileAndDepartments();