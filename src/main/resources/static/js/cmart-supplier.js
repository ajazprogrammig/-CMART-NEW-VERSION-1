window.CmartSupplierModule = (() => {
    function mount(viewPort) {
        const css = `
.sup-card { background: #ffffff; border-radius: 12px; padding: 24px 28px; box-shadow: 0 4px 18px rgba(0,0,0,0.06); margin-bottom: 20px; }
.sup-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
.sup-card h2 { font-size: 22px; margin: 0 0 4px; color: #111827; }
.sup-sub { font-size: 13px; color: #4b5563; margin: 0; }
.sup-quick-search { min-width: 260px; padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; background: #f8fafc; color: #111827; }
.sup-quick-search:focus { outline: none; border-color: #2563eb; background: #ffffff; box-shadow: 0 0 0 3px rgba(37,99,235,0.12); }
.sup-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
@media (max-width: 860px) { .sup-grid { grid-template-columns: 1fr; } }
.sup-field { display: flex; flex-direction: column; gap: 6px; }
.sup-field label { font-size: 13px; font-weight: 600; color: #374151; }
.sup-field input, .sup-field select { padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 14px; background: #ffffff; color: #111827; }
.sup-field input:focus, .sup-field select:focus { outline: none; border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,0.12); }
.sup-actions { display: flex; gap: 10px; margin-top: 20px; }
.sup-btn-save { background: #2563eb; color: #ffffff; border: none; padding: 10px 20px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; }
.sup-btn-save:hover { background: #1d4ed8; }
.sup-btn-clr { background: #e5e7eb; color: #111827; border: none; padding: 10px 16px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; }
.sup-msg { margin-top: 14px; padding: 10px 14px; border-radius: 8px; font-size: 13px; background: #ecfdf5; color: #065f46; word-break: break-word; }
.sup-msg.err { background: #fee2e2; color: #991b1b; }
.sup-tbl-wrap { overflow-x: auto; margin-top: 12px; }
.sup-tbl { width: 100%; border-collapse: collapse; font-size: 13px; }
.sup-tbl th, .sup-tbl td { padding: 9px 10px; border-bottom: 1px solid #e5e7eb; text-align: left; }
.sup-tbl th { background: #f9fafb; font-weight: 700; }
`;

        const html = `
<div class="sup-card">
    <div class="sup-top">
        <div>
            <h2>Add Supplier</h2>
            <p class="sup-sub">Location dropdown Location table se automatically load hota hai.</p>
        </div>
        <input id="locFilterInput" class="sup-quick-search" type="text" placeholder="Search location...">
    </div>
    <form id="supForm">
        <div class="sup-grid">
            <div class="sup-field">
                <label for="supplierName">Supplier Name *</label>
                <input id="supplierName" type="text" required>
            </div>
            <div class="sup-field">
                <label for="contactPerson">Contact Person</label>
                <input id="contactPerson" type="text">
            </div>
            <div class="sup-field">
                <label for="mobile">Mobile</label>
                <input id="mobile" type="text">
            </div>
            <div class="sup-field">
                <label for="email">Email</label>
                <input id="email" type="email">
            </div>
            <div class="sup-field">
                <label for="locationSelect">Location *</label>
                <select id="locationSelect" name="locationId" required>
                    <option value="">-- Select Location --</option>
                </select>
            </div>
        </div>
        <div class="sup-actions">
            <button type="submit" class="sup-btn-save">Save Supplier</button>
            <button type="button" id="supClearBtn" class="sup-btn-clr">Clear</button>
        </div>
    </form>
    <div id="supMsg" class="sup-msg" style="display:none;"></div>
</div>

<div class="sup-card">
    <h2>Saved Suppliers</h2>
    <div class="sup-tbl-wrap">
        <table class="sup-tbl">
            <thead>
                <tr>
                    <th>Code</th><th>Name</th><th>Contact</th><th>Mobile</th>
                    <th>Address</th><th>City</th><th>State</th><th>Pincode</th><th>Location ID</th>
                </tr>
            </thead>
            <tbody id="supTableBody"></tbody>
        </table>
    </div>
</div>`;

        const js = `
(async () => {
    const locFilterInput = document.getElementById("locFilterInput");
    const locationSelect = document.getElementById("locationSelect");
    const supForm = document.getElementById("supForm");
    const supClearBtn = document.getElementById("supClearBtn");
    const supMsg = document.getElementById("supMsg");
    const supTableBody = document.getElementById("supTableBody");
    const esc = window.CmartApi.escapeHtml;

    let allLocations = [];
    const norm = (v) => String(v ?? "").trim().toLowerCase();

    function formatLocationLabel(loc) {
        if (!loc || typeof loc !== "object") return "";
        if (loc.location && String(loc.location).trim()) {
            return String(loc.location).trim();
        }
        const area = String(loc.localArea ?? loc.local_area ?? "").trim();
        const city = String(loc.city ?? "").trim();
        const district = String(loc.district ?? "").trim();
        const state = String(loc.state ?? "").trim();
        const country = String(loc.country ?? "").trim();
        const pincode = String(loc.pincode ?? "").trim();
        const mainPart = [area, city, district, state, country].filter(Boolean).join(" ");
        return pincode ? (mainPart ? mainPart + "-" + pincode : pincode) : mainPart;
    }

    function getLocationId(loc) {
        if (!loc || typeof loc !== "object") return "";
        return String(loc.locationId ?? loc.location_id ?? loc.id ?? "").trim();
    }

    function syncLocationAttr() {
        const v = String(locationSelect.value || "").trim();
        if (v) {
            locationSelect.setAttribute("locationId", v);
            locationSelect.setAttribute("data-location-id", v);
        } else {
            locationSelect.removeAttribute("locationId");
            locationSelect.removeAttribute("data-location-id");
        }
    }

    function showSupplierStatus(text, isErr = false) {
        supMsg.style.display = "block";
        supMsg.className = isErr ? "sup-msg err" : "sup-msg";
        supMsg.textContent = text;
    }

    function renderLocationOptions(selectedId = "") {
        const q = norm(locFilterInput ? locFilterInput.value : "");
        const current = String(selectedId || locationSelect.value || "").trim();

        locationSelect.innerHTML = "";
        const defOpt = document.createElement("option");
        defOpt.value = "";
        defOpt.setAttribute("locationId", "");
        defOpt.textContent = "-- Select Location --";
        locationSelect.appendChild(defOpt);

        allLocations.forEach((loc) => {
            const id = getLocationId(loc);
            const label = formatLocationLabel(loc);
            if (!id || !label) return;
            if (q && !norm(label).includes(q) && !norm(id).includes(q)) return;

            const opt = document.createElement("option");
            opt.value = id;
            opt.setAttribute("locationId", id);
            opt.textContent = label;
            if (current && norm(id) === norm(current)) {
                opt.selected = true;
            }
            locationSelect.appendChild(opt);
        });

        syncLocationAttr();
    }

    if (locFilterInput) {
        locFilterInput.addEventListener("input", () => renderLocationOptions());
    }
    locationSelect.addEventListener("change", syncLocationAttr);

    async function loadLocationsFromApi() {
        try {
            const res = await fetch("/api/locations", { credentials: "same-origin" });
            if (!res.ok) {
                allLocations = [];
                renderLocationOptions("");
                showSupplierStatus("Location load nahi ho paayi (" + res.status + ").", true);
                return;
            }
            const data = await res.json();
            allLocations = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderLocationOptions("");
        } catch (err) {
            allLocations = [];
            renderLocationOptions("");
            showSupplierStatus("Location load error: " + err.message, true);
        }
    }

    async function loadSuppliersFromApi() {
        try {
            const res = await fetch("/api/suppliers", { credentials: "same-origin" });
            if (!res.ok) {
                supTableBody.innerHTML = '<tr><td colspan="9">Suppliers load nahi ho paaye (' + res.status + ').</td></tr>';
                return;
            }
            const data = await res.json();
            const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            supTableBody.innerHTML = "";
            if (list.length === 0) {
                supTableBody.innerHTML = '<tr><td colspan="9">No suppliers found.</td></tr>';
                return;
            }
            list.forEach((s) => {
                const tr = document.createElement("tr");
                const locIdVal = s.locationId ?? s.location_id ?? s.location?.locationId ?? s.location?.location_id ?? "";
                tr.innerHTML = \`<td><strong>\${esc(s.supplierCode)}</strong></td><td>\${esc(s.supplierName)}</td><td>\${esc(s.contactPerson)}</td><td>\${esc(s.mobile)}</td><td>\${esc(s.address)}</td><td>\${esc(s.city)}</td><td>\${esc(s.state)}</td><td>\${esc(s.pincode)}</td><td>\${esc(locIdVal)}</td>\`;
                supTableBody.appendChild(tr);
            });
        } catch (_) {
            supTableBody.innerHTML = '<tr><td colspan="9">Network error loading suppliers.</td></tr>';
        }
    }

    supClearBtn.addEventListener("click", () => {
        supForm.reset();
        if (locFilterInput) locFilterInput.value = "";
        renderLocationOptions("");
        supMsg.style.display = "none";
    });

    supForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = document.getElementById("supplierName").value.trim();
        const locIdRaw = String(locationSelect.value || locationSelect.getAttribute("locationId") || "").trim();
        if (!name || !locIdRaw) {
            showSupplierStatus("Supplier Name aur Location dono select karna zaroori hai.", true);
            return;
        }

        const locIdNum = Number(locIdRaw);
        const locationIdVal = Number.isNaN(locIdNum) ? locIdRaw : locIdNum;

        const payload = {
            supplierName: name,
            contactPerson: document.getElementById("contactPerson").value.trim() || null,
            mobile: document.getElementById("mobile").value.trim() || null,
            email: document.getElementById("email").value.trim() || null,
            locationId: locationIdVal
        };

        const res = await window.CmartApi.requestJson("/api/suppliers", {
            method: "POST",
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            showSupplierStatus("Save failed (" + res.status + "): " + (await res.text()), true);
            return;
        }

        const rawSaved = await res.json();
        const savedObj = (rawSaved && typeof rawSaved === "object" && !Array.isArray(rawSaved))
            ? rawSaved
            : {};
        const targetObj = (savedObj.data && typeof savedObj.data === "object" && !Array.isArray(savedObj.data))
            ? savedObj.data
            : savedObj;

        if (targetObj.locationId === undefined && targetObj.location_id === undefined) {
            targetObj.locationId = locationIdVal;
            targetObj.location_id = locationIdVal;
        }
        if (savedObj !== targetObj && savedObj.locationId === undefined && savedObj.location_id === undefined) {
            savedObj.locationId = locationIdVal;
            savedObj.location_id = locationIdVal;
        }

        showSupplierStatus(
            "Saved supplier: " + (targetObj.supplierCode || name) + " (Location ID: " + (targetObj.locationId ?? targetObj.location_id) + ")",
            false
        );
        supClearBtn.click();
        await loadLocationsFromApi();
        await loadSuppliersFromApi();
    });

    await loadLocationsFromApi();
    await loadSuppliersFromApi();
})();`;

        window.CmartApi.applyStyles("cmart-supplier-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { mount };
})();