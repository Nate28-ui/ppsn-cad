const API_BASE = "http://localhost:3000";

// Shared list of allowed statuses (should match backend)
const STATUS_OPTIONS = ["available", "enroute", "onscene", "busy"];

const STATUS_LABELS = {
  available: "Available (10-8)",
  enroute: "Enroute (10-97)",
  onscene: "On scene (10-23)",
  busy: "Busy (10-6)",
};

function formatStatusLabel(status) {
  if (!status) return "UNKNOWN";
  const key = String(status).toLowerCase();
  return STATUS_LABELS[key] || STATUS_LABELS.available;
}

// Global dropdown state
let statusMenu = null;
let activeUnitId = null;
let activeRow = null;

/**
 * Create a single global dropdown menu attached to document.body
 */
function ensureStatusMenu() {
  if (statusMenu) return statusMenu;

  const menu = document.createElement("div");
  menu.id = "status-dropdown-menu";
  menu.style.position = "absolute";
  menu.style.minWidth = "12.5rem";
  menu.style.background = "#111827"; // slightly lighter than row
  menu.style.border = "1px solid #4b5563";
  menu.style.borderRadius = "0.375rem";
  menu.style.padding = "0.25rem 0";
  menu.style.boxShadow = "0 12px 20px -5px rgba(0,0,0,0.7)";
  menu.style.display = "none";
  menu.style.zIndex = "1000";

  document.body.appendChild(menu);
  statusMenu = menu;
  return menu;
}

function hideStatusMenu() {
  if (!statusMenu) return;
  statusMenu.style.display = "none";
  activeUnitId = null;
  activeRow = null;
}

function openStatusMenuForPill(pillEl, unitId, row, currentStatus) {
  const menu = ensureStatusMenu();
  menu.innerHTML = "";

  activeUnitId = unitId;
  activeRow = row;

  STATUS_OPTIONS.forEach((opt) => {
    const item = document.createElement("button");
    item.type = "button";
    item.textContent = formatStatusLabel(opt);
    item.style.display = "block";
    item.style.width = "100%";
    item.style.textAlign = "left";
    item.style.padding = "0.4rem 0.85rem";
    item.style.border = "none";
    item.style.background = "transparent";
    item.style.color = "#e5e7eb";
    item.style.cursor = "pointer";
    item.style.fontSize = "0.8rem";

    if (opt === currentStatus) {
      item.style.background = "#1f2937";
    }

    item.addEventListener("mouseenter", () => {
      item.style.background = "#1f2937";
    });
    item.addEventListener("mouseleave", () => {
      if (opt !== currentStatus) {
        item.style.background = "transparent";
      }
    });

    item.addEventListener("click", (event) => {
      event.stopPropagation();
      hideStatusMenu();
      updateUnitStatus(unitId, opt, row);
    });

    menu.appendChild(item);
  });

  // Position menu under the pill using screen coordinates
  const rect = pillEl.getBoundingClientRect();
  const top = rect.bottom + window.scrollY + 6; // 6px below pill
  const left = rect.left + window.scrollX;

  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;
  menu.style.display = "block";
}

async function fetchUnits() {
  const tbody = document.getElementById("units-body");
  const errorDiv = document.getElementById("error");

  tbody.innerHTML = `<tr><td colspan="5">Loading units…</td></tr>`;
  errorDiv.style.display = "none";

  try {
    const res = await fetch(`${API_BASE}/api/admin/units-dev`);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const units = await res.json();

    if (!units || units.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5">No units found.</td></tr>`;
      return;
    }

    tbody.innerHTML = "";

    for (const unit of units) {
      const tr = document.createElement("tr");
      tr.dataset.id = unit.id;

      const currentStatus = unit.status || "available";
      const statusClass = `status-${String(currentStatus).toLowerCase()}`;

      const lastSeen = unit.last_seen_at
        ? new Date(unit.last_seen_at).toLocaleString()
        : "—";

      const location =
        unit.lat != null && unit.lng != null
          ? `${unit.lat.toFixed(4)}, ${unit.lng.toFixed(4)}`
          : "—";

      // Callsign
      const callsignTd = document.createElement("td");
      callsignTd.innerHTML = `<span class="pill">${unit.callsign || "—"}</span>`;

      // Badge
      const badgeTd = document.createElement("td");
      badgeTd.textContent = unit.badge || "—";

      // Status cell with pill (opens dropdown)
      const statusTd = document.createElement("td");
      const statusSpan = document.createElement("span");
      statusSpan.className = `status status-pill ${statusClass}`;
      statusSpan.textContent = formatStatusLabel(currentStatus);
      statusSpan.style.cursor = "pointer";
      statusSpan.title = "Click to change status";

      statusSpan.addEventListener("click", (event) => {
        event.stopPropagation();
        const isActive = activeUnitId === unit.id;
        if (isActive && statusMenu && statusMenu.style.display === "block") {
          hideStatusMenu();
          return;
        }
        openStatusMenuForPill(
          statusSpan,
          unit.id,
          tr,
          currentStatus.toLowerCase()
        );
      });

      statusTd.appendChild(statusSpan);

      // Last seen
      const lastSeenTd = document.createElement("td");
      lastSeenTd.textContent = lastSeen;

      // Location
      const locationTd = document.createElement("td");
      locationTd.textContent = location;

      tr.appendChild(callsignTd);
      tr.appendChild(badgeTd);
      tr.appendChild(statusTd);
      tr.appendChild(lastSeenTd);
      tr.appendChild(locationTd);

      tbody.appendChild(tr);
    }
  } catch (err) {
    console.error(err);
    errorDiv.textContent = `Failed to load units: ${err.message}`;
    errorDiv.style.display = "block";
    tbody.innerHTML = `<tr><td colspan="5">Error loading units.</td></tr>`;
  }
}

async function updateUnitStatus(id, newStatus, row) {
  const errorDiv = document.getElementById("error");
  errorDiv.style.display = "none";

  const statusSpan = row.querySelector(".status-pill");
  const lastSeenTd = row.children[3]; // 0: callsign, 1: badge, 2: status, 3: lastSeen, 4: location

  const originalLabel = statusSpan.textContent;
  statusSpan.textContent = "Updating…";
  statusSpan.style.opacity = "0.7";

  try {
    const res = await fetch(`${API_BASE}/api/admin/units-dev/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: newStatus }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const updated = await res.json();

    statusSpan.textContent = formatStatusLabel(updated.status);
    statusSpan.className = `status status-pill status-${String(
      updated.status
    ).toLowerCase()}`;
    statusSpan.style.opacity = "1";

    if (updated.last_seen_at) {
      lastSeenTd.textContent = new Date(
        updated.last_seen_at
      ).toLocaleString();
    }
  } catch (err) {
    console.error(err);
    errorDiv.textContent = `Failed to update status: ${err.message}`;
    errorDiv.style.display = "block";
    statusSpan.textContent = originalLabel;
    statusSpan.style.opacity = "1";
  }
}

document.getElementById("refresh").addEventListener("click", () => {
  hideStatusMenu();
  fetchUnits();
});

// Close dropdown when clicking outside or on ESC
document.addEventListener("click", (event) => {
  if (
    statusMenu &&
    statusMenu.style.display === "block" &&
    !statusMenu.contains(event.target)
  ) {
    hideStatusMenu();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    hideStatusMenu();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  ensureStatusMenu();
  fetchUnits();
});