window.CmartSupplierModule = (() => {
    function mount(viewPort) {
        const css = `
.sup-card { background: #ffffff; border-radius: 12px; padding: 24px 28px; box-shadow: 0 4px 18px rgba(0,0,0,0.06); margin-bottom: 20px; }
.sup-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
.sup-card h2 { font-size: 22px; margin: 0 0 4px; color: #111827; }
.sup-sub { font-size: 13px; color: #4b5563; margin: 0; }
.sup-quick-search { min-width: 260px; padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; background: #f8fafc; color: #111827; }
.sup-quick-search:focus { outline: none; border-color: #2563eb; background: #ffffff; box-shadow: 0 0 0 3px rgba(37,99,235,0.12); }
.sup-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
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
            <p class="sup-sub">Location dropdowns sirf Location table se load hote hain. Bina created location ke Supplier save nahi hoga.</p>
        </div>
        <input id="locFilterInput" class="sup-quick-search" type="text" placeholder="Filter location (state, city, pincode, area)...">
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
                <label for="countrySelect">Country *</label>
                <select id="countrySelect"><option value="">-- Select Country --</option></select>
            </div>
            <div class="sup-field">
                <label for="stateSelect">State *</label>
                <select id="stateSelect"><option value="">-- Select State --</option></select>
            </div>
            <div class="sup-field">
                <label for="districtSelect">District</label>
                <select id="districtSelect"><option value="">-- Select District --</option></select>
            </div>
            <div class="sup-field">
                <label for="citySelect">City *</label>
                <select id="citySelect"><option value="">-- Select City --</option></select>
            </div>
            <div class="sup-field">
                <label for="pincodeSelect">Pincode</label>
                <select id="pincodeSelect"><option value="">-- Select Pincode --</option></select>
            </div>
            <div class="sup-field">
                <label for="localAreaSelect">Local Area</label>
                <select id="localAreaSelect"><option value="">-- Select Local Area --</option></select>
            </div>
            <div class="sup-field">
                <label for="gstin">GSTIN</label>
                <input id="gstin" type="text" maxlength="15" placeholder="Enter 15-digit GSTIN">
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
                    <th>Address</th><th>City</th><th>State</th><th>Pincode</th><th>GSTIN</th>
                </tr>
            </thead>
            <tbody id="supTableBody"></tbody>
        </table>
    </div>
</div>`;

        const js = `
(async () => {
    const locFilterInput = document.getElementById("locFilterInput");
    const countrySelect = document.getElementById("countrySelect");
    const stateSelect = document.getElementById("stateSelect");
    const districtSelect = document.getElementById("districtSelect");
    const citySelect = document.getElementById("citySelect");
    const pincodeSelect = document.getElementById("pincodeSelect");
    const localAreaSelect = document.getElementById("localAreaSelect");
    const supForm = document.getElementById("supForm");
    const supClearBtn = document.getElementById("supClearBtn");
    const supMsg = document.getElementById("supMsg");
    const supTableBody = document.getElementById("supTableBody");
    const esc = window.CmartApi.escapeHtml;

    let dbLocations = [];
    const norm = (v) => String(v ?? "").trim().toLowerCase();

    function showSupplierStatus(text, isErr = false) {
        supMsg.style.display = "block";
        supMsg.className = isErr ? "sup-msg err" : "sup-msg";
        supMsg.textContent = text;
    }

    function matchesSearch(loc) {
        const q = norm(locFilterInput ? locFilterInput.value : "");
        if (!q) return true;
        const hay = [loc.country, loc.state, loc.stateCode, loc.district, loc.districtCode, loc.city, loc.pincode, loc.localArea]
            .map(norm)
            .join(" ");
        return hay.includes(q);
    }

    function fillSelect(selectEl, rows, placeholder, currentVal) {
        const map = new Map();
        rows.forEach((r) => {
            if (!r.value) return;
            const k = norm(r.value);
            if (!map.has(k)) {
                map.set(k, { value: r.value, label: r.label || r.value, locationId: r.locationId || "" });
            }
        });

        selectEl.innerHTML = "";
        const defOpt = document.createElement("option");
        defOpt.value = "";
        defOpt.textContent = placeholder;
        selectEl.appendChild(defOpt);

        let matched = false;
        map.forEach((item) => {
            const opt = document.createElement("option");
            opt.value = item.value;
            opt.textContent = item.label;
            if (item.locationId) opt.dataset.locationId = item.locationId;
            if (currentVal && norm(item.value) === norm(currentVal)) {
                opt.selected = true;
                matched = true;
            }
            selectEl.appendChild(opt);
        });
        if (!matched) selectEl.value = "";
    }

    function renderCascadingDropdowns(stateObj = {}) {
        const filtered = dbLocations.filter(matchesSearch);
        const cVal = stateObj.country ?? countrySelect.value;
        const sVal = stateObj.state ?? stateSelect.value;
        const dVal = stateObj.district ?? districtSelect.value;
        const ciVal = stateObj.city ?? citySelect.value;
        const pVal = stateObj.pincode ?? pincodeSelect.value;
        const aVal = stateObj.localArea ?? localAreaSelect.value;

        fillSelect(
            countrySelect,
            filtered.filter((l) => l.country).map((l) => ({ value: l.country, label: l.country, locationId: l.locationId })),
            "-- Select Country --",
            cVal
        );

        const byCountry = filtered.filter((l) => !cVal || norm(l.country) === norm(cVal));
        fillSelect(
            stateSelect,
            byCountry.filter((l) => l.state).map((l) => ({
                value: l.state,
                label: l.stateCode ? \`\${l.state} (\${l.stateCode})\` : l.state,
                locationId: l.locationId
            })),
            "-- Select State --",
            sVal
        );

        const byState = byCountry.filter((l) => !sVal || norm(l.state) === norm(sVal));
        fillSelect(
            districtSelect,
            byState.filter((l) => l.district).map((l) => ({
                value: l.district,
                label: l.districtCode ? \`\${l.district} (\${l.districtCode})\` : l.district,
                locationId: l.locationId
            })),
            "-- Select District --",
            dVal
        );

        const byDistrict = byState.filter((l) => !dVal || norm(l.district) === norm(dVal));
        fillSelect(
            citySelect,
            byDistrict.filter((l) => l.city).map((l) => ({ value: l.city, label: l.city, locationId: l.locationId })),
            "-- Select City --",
            ciVal
        );

        const byCity = byDistrict.filter((l) => !ciVal || norm(l.city) === norm(ciVal));
        fillSelect(
            pincodeSelect,
            byCity.filter((l) => l.pincode).map((l) => ({ value: l.pincode, label: l.pincode, locationId: l.locationId })),
            "-- Select Pincode --",
            pVal
        );

        const byPin = byCity.filter((l) => !pVal || norm(l.pincode) === norm(pVal));
        fillSelect(
            localAreaSelect,
            byPin.filter((l) => l.localArea).map((l) => ({ value: l.localArea, label: l.localArea, locationId: l.locationId })),
            "-- Select Local Area --",
            aVal
        );
    }

    async function onLocationFieldChange(selectEl, fieldName) {
        const val = selectEl.value;
        if (!val) {
            const resetMap = {
                country: { country: "", state: "", district: "", city: "", pincode: "", localArea: "" },
                state: { state: "", district: "", city: "", pincode: "", localArea: "" },
                district: { district: "", city: "", pincode: "", localArea: "" },
                city: { city: "", pincode: "", localArea: "" },
                pincode: { pincode: "", localArea: "" },
                localArea: { localArea: "" }
            };
            renderCascadingDropdowns(resetMap[fieldName] || {});
            return;
        }

        const opt = selectEl.options[selectEl.selectedIndex];
        const locId = opt?.dataset?.locationId || "";
        let detail = null;

        if (locId) {
            try {
                const r = await fetch(\`/api/locations/\${locId}\`, { credentials: "same-origin" });
                if (r.ok) detail = await r.json();
            } catch (_) {}
        }

        if (!detail) {
            try {
                const rAll = await fetch("/api/locations", { credentials: "same-origin" });
                if (rAll.ok) {
                    const list = await rAll.json();
                    if (Array.isArray(list)) {
                        dbLocations = list;
                        const candidates = list.filter((l) => norm(l[fieldName]) === norm(val));
                        if (candidates.length === 1) detail = candidates[0];
                    }
                }
            } catch (_) {}
        }

        if (detail) {
            renderCascadingDropdowns({
                country: detail.country || countrySelect.value || "",
                state: detail.state || "",
                district: detail.district || "",
                city: detail.city || "",
                pincode: detail.pincode || "",
                localArea: detail.localArea || ""
            });
        } else {
            const childReset = {
                country: { country: val, state: "", district: "", city: "", pincode: "", localArea: "" },
                state: { state: val, district: "", city: "", pincode: "", localArea: "" },
                district: { district: val, city: "", pincode: "", localArea: "" },
                city: { city: val, pincode: "", localArea: "" },
                pincode: { pincode: val, localArea: "" },
                localArea: { localArea: val }
            };
            renderCascadingDropdowns(childReset[fieldName] || {});
        }
    }

    if (locFilterInput) {
        locFilterInput.addEventListener("input", () => renderCascadingDropdowns());
    }
    countrySelect.addEventListener("change", () => onLocationFieldChange(countrySelect, "country"));
    stateSelect.addEventListener("change", () => onLocationFieldChange(stateSelect, "state"));
    districtSelect.addEventListener("change", () => onLocationFieldChange(districtSelect, "district"));
    citySelect.addEventListener("change", () => onLocationFieldChange(citySelect, "city"));
    pincodeSelect.addEventListener("change", () => onLocationFieldChange(pincodeSelect, "pincode"));
    localAreaSelect.addEventListener("change", () => onLocationFieldChange(localAreaSelect, "localArea"));

    async function loadLocationsFromApi() {
        try {
            const res = await fetch("/api/locations", { credentials: "same-origin" });
            if (!res.ok) {
                dbLocations = [];
                renderCascadingDropdowns({ country: "", state: "", district: "", city: "", pincode: "", localArea: "" });
                showSupplierStatus("Location table API error (" + res.status + "). Pehle Location create karein.", true);
                return;
            }
            const list = await res.json();
            dbLocations = Array.isArray(list) ? list : [];
            renderCascadingDropdowns({ country: "", state: "", district: "", city: "", pincode: "", localArea: "" });
        } catch (err) {
            dbLocations = [];
            renderCascadingDropdowns({ country: "", state: "", district: "", city: "", pincode: "", localArea: "" });
            showSupplierStatus("Location details load nahi ho paayi: " + err.message, true);
        }
    }

    async function loadSuppliersFromApi() {
        try {
            const res = await fetch("/api/suppliers", { credentials: "same-origin" });
            if (!res.ok) {
                supTableBody.innerHTML = '<tr><td colspan="9">Suppliers load nahi ho paaye (' + res.status + ').</td></tr>';
                return;
            }
            const list = await res.json();
            supTableBody.innerHTML = "";
            if (!Array.isArray(list) || list.length === 0) {
                supTableBody.innerHTML = '<tr><td colspan="9">No suppliers found.</td></tr>';
                return;
            }
            list.forEach((s) => {
                const tr = document.createElement("tr");
                tr.innerHTML = \`<td><strong>\${esc(s.supplierCode)}</strong></td><td>\${esc(s.supplierName)}</td><td>\${esc(s.contactPerson)}</td><td>\${esc(s.mobile)}</td><td>\${esc(s.address)}</td><td>\${esc(s.city)}</td><td>\${esc(s.state)}</td><td>\${esc(s.pincode)}</td><td>\${esc(s.gstin)}</td>\`;
                supTableBody.appendChild(tr);
            });
        } catch (_) {
            supTableBody.innerHTML = '<tr><td colspan="9">Network error loading suppliers.</td></tr>';
        }
    }

    supClearBtn.addEventListener("click", () => {
        supForm.reset();
        if (locFilterInput) locFilterInput.value = "";
        renderCascadingDropdowns({ country: "", state: "", district: "", city: "", pincode: "", localArea: "" });
        supMsg.style.display = "none";
    });

    supForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = document.getElementById("supplierName").value.trim();
        if (!name) return;

        const country = countrySelect.value.trim();
        const state = stateSelect.value.trim();
        const district = districtSelect.value.trim();
        const city = citySelect.value.trim();
        const pincode = pincodeSelect.value.trim();
        const localArea = localAreaSelect.value.trim();

        const matchedLocation = dbLocations.find((l) => {
            const cOk = !country || norm(l.country) === norm(country);
            const sOk = !state || norm(l.state) === norm(state);
            const dOk = !district || norm(l.district) === norm(district);
            const ciOk = !city || norm(l.city) === norm(city);
            const pOk = !pincode || norm(l.pincode) === norm(pincode);
            const aOk = !localArea || norm(l.localArea) === norm(localArea);
            return cOk && sOk && dOk && ciOk && pOk && aOk && (state || city || pincode);
        });

        if (!matchedLocation) {
            showSupplierStatus("Location table mein yeh location created nahi hai. Pehle Add -> Location se location banayein, Supplier create nahi hoga.", true);
            return;
        }

        const res = await window.CmartApi.requestJson("/api/suppliers", {
            method: "POST",
            body: JSON.stringify({
                supplierName: name,
                contactPerson: document.getElementById("contactPerson").value.trim() || null,
                mobile: document.getElementById("mobile").value.trim() || null,
                email: document.getElementById("email").value.trim() || null,
                address: [localArea || matchedLocation.localArea, district || matchedLocation.district, country || matchedLocation.country].filter(Boolean).join(", ") || null,
                country: country || matchedLocation.country || null,
                state: state || matchedLocation.state || null,
                district: district || matchedLocation.district || null,
                city: city || matchedLocation.city || null,
                pincode: pincode || matchedLocation.pincode || null,
                localArea: localArea || matchedLocation.localArea || null,
                gstin: document.getElementById("gstin").value.trim() || null
            })
        });
        if (!res.ok) {
            showSupplierStatus("Save failed (" + res.status + "): " + (await res.text()), true);
            return;
        }
        const saved = await res.json();
        showSupplierStatus("Saved supplier: " + (saved.supplierCode || name), false);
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