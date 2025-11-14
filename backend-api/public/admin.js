async function fetchUnits() {
  const tbody = document.getElementById("units-body");
  const errorDiv = document.getElementById("error");

  tbody.innerHTML = `<tr><td colspan="5">Loading units…</td></tr>`;
  errorDiv.style.display = "none";

  try {
    // If your API is actually /api/units, change this line:
    const res = await fetch("http://localhost:3000/api/admin/units-dev");

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const units = Array.isArray(data) ? data : data.units;

    if (!units || units.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5">No units found.</td></tr>`;
      return;
    }

    tbody.innerHTML = "";

    for (const unit of units) {
      const tr = document.createElement("tr");

      const statusClass = unit.status
        ? `status-${String(unit.status).toLowerCase()}`
        : "status";

      const lastSeen = unit.last_seen_at
        ? new Date(unit.last_seen_at).toLocaleString()
        : "—";

      const location =
        unit.lat != null && unit.lng != null
          ? `${unit.lat.toFixed(4)}, ${unit.lng.toFixed(4)}`
          : "—";

      tr.innerHTML = `
        <td><span class="pill">${unit.callsign || "—"}</span></td>
        <td>${unit.badge || "—"}</td>
        <td><span class="status ${statusClass}">${unit.status || "UNKNOWN"}</span></td>
        <td>${lastSeen}</td>
        <td>${location}</td>
      `;

      tbody.appendChild(tr);
    }
  } catch (err) {
    console.error(err);
    errorDiv.textContent = `Failed to load units: ${err.message}`;
    errorDiv.style.display = "block";
    tbody.innerHTML = `<tr><td colspan="5">Error loading units.</td></tr>`;
  }
}

document.getElementById("refresh").addEventListener("click", fetchUnits);
document.addEventListener("DOMContentLoaded", fetchUnits);