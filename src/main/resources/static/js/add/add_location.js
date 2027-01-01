(() => {
    const modeAddBtn = document.getElementById("locModeAddBtn");
    const modeUpdateBtn = document.getElementById("locModeUpdateBtn");
    const addCard = document.getElementById("locAddCard");
    const updateSection = document.getElementById("locUpdateSection");

    const addForm = document.getElementById("locAddForm");
    const countryInput = document.getElementById("locCountryInput");
    const stateInput = document.getElementById("locStateInput");
    const stateCodeInput = document.getElementById("locStateCodeInput");
    const districtInput = document.getElementById("locDistrictInput");
    const districtCodeInput = document.getElementById("locDistrictCodeInput");
    const cityInput = document.getElementById("locCityInput");
    const pincodeInput = document.getElementById("locPincodeInput");
    const areaInput = document.getElementById("locAreaInput");
    const statusSelect = document.getElementById("locStatusSelect");
    const clearBtn = document.getElementById("locClearBtn");
    const msgEl = document.getElementById("locMsg");

    const searchCityEl = document.getElementById("locSearchCity");
    const searchStateEl = document.getElementById("locSearchState");
    const searchPincodeEl = document.getElementById("locSearchPincode");
    const searchStatusEl = document.getElementById("locSearchStatus");
    const reloadBtn = document.getElementById("locReloadBtn");
    const resetFilterBtn = document.getElementById("locResetFilterBtn");
    const tableEl = document.getElementById("locUpdateTable");
    const tbody = document.getElementById("locUpdateTableBody");
    const pagerEl = document.getElementById("locBatchPager");

    const modal = document.getElementById("locEditModal");
    const editForm = document.getElementById("locEditForm");
    const closeModalBtn = document.getElementById("locCloseModalBtn");
    const cancelModalBtn = document.getElementById("mLocationCancelBtn");

    const common = window.CmartCommon || window;
    const escapeHtml = common.escapeHtml;
    const attachTableSortAndPagination = common.attachTableSortAndPagination;
    const handlePayloadNotice = common.handlePayloadNotice;
    const showWaitingCircle = common.showWaitingCircle || (() => {});
    const hideWaitingCircle = common.hideWaitingCircle || (() => {});

    let locationsCache = [];
    let locTableCtrl = null;

    function showMsg(text, isError = false) {
        if (!msgEl) return;
        msgEl.style.display = "block";
        msgEl.classList.toggle("err", !!isError);
        msgEl.textContent = text;
    }

    function setMode(mode) {
        const isAdd = mode === "add";
        modeAddBtn?.classList.toggle("active", isAdd);
        modeUpdateBtn?.classList.toggle("active", !isAdd);
        modeAddBtn?.setAttribute("aria-pressed", String(isAdd));
        modeUpdateBtn?.setAttribute("aria-pressed", String(!isAdd));

        if (addCard) addCard.style.display = isAdd ? "block" : "none";
        if (updateSection) updateSection.style.display = isAdd ? "none" : "block";
        if (modal) modal.style.display = "none";

        if (!isAdd) {
            fetchLocations({ showNotice: true });
        }
    }

    function normalizeLocationRow(r) {
        const activeVal = r?.isActive ?? r?.is_active;
        const active = activeVal === 1 || String(r?.status ?? "").toLowerCase() === "active";
        return {
            raw: r,
            locationId: Number(r?.locationId ?? r?.location_id ?? 0),
            country: String(r?.country ?? ""),
            state: String(r?.state ?? ""),
            district: String(r?.district ?? ""),
            city: String(r?.city ?? ""),
            pincode: String(r?.pincode ?? ""),
            localArea: String(r?.localArea ?? r?.local_area ?? ""),
            isActive: active ? 1 : 0,
            status: active ? "Active" : "Inactive"
        };
    }

    function renderLocationRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(r.locationId)}</td>
            <td>${escapeHtml(r.country)}</td>
            <td>${escapeHtml(r.state)}</td>
            <td>${escapeHtml(r.district)}</td>
            <td>${escapeHtml(r.city)}</td>
            <td>${escapeHtml(r.pincode)}</td>
            <td>${escapeHtml(r.localArea)}</td>
            <td><span class="${r.isActive === 1 ? "loc-badge-active" : "loc-badge-inactive"}">${escapeHtml(r.status)}</span></td>
            <td>
                <button type="button" class="loc-btn-sm edit" data-location-id="${escapeHtml(r.locationId)}" data-idx="${idx}">Edit</button>
                <button type="button" class="loc-btn-sm del" data-id="${escapeHtml(r.locationId)}">Delete</button>
            </td>
        `;
        return tr;
    }

    function renderTable(rows) {
        if (!tableEl || !tbody) return;
        const normalized = Array.isArray(rows) ? rows.map(normalizeLocationRow) : [];

        if (typeof attachTableSortAndPagination === "function") {
            if (!locTableCtrl) {
                locTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "locationId",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="9">No locations found.</td></tr>`,
                    renderRow: renderLocationRow
                });
            } else {
                locTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="9">No locations found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, idx) => renderLocationRow(r, idx).outerHTML).join("");
    }

    async function fetchLocations({ showNotice = true } = {}) {
        showWaitingCircle("Loading locations...");
        try {
            const qs = new URLSearchParams();
            if (searchCityEl?.value.trim()) qs.set("city", searchCityEl.value.trim());
            if (searchStateEl?.value.trim()) qs.set("state", searchStateEl.value.trim());
            if (searchPincodeEl?.value.trim()) qs.set("pincode", searchPincodeEl.value.trim());
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

            const url = qs.toString() ? `/api/locations?${qs.toString()}` : "/api/locations";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json().catch(() => ({})) : {};
            hideWaitingCircle();

            if (showNotice && typeof handlePayloadNotice === "function") {
                await handlePayloadNotice(data, "Result Limit Notice");
            }

            locationsCache = res.ok
                ? (Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []))
                : [];
            renderTable(locationsCache);
        } catch (err) {
            hideWaitingCircle();
            console.error("Failed to fetch locations:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="9">Failed to load locations.</td></tr>`;
        } finally {
            hideWaitingCircle();
        }
    }

    function openEditModal(row) {
        document.getElementById("mLocationId").value = row.locationId ?? row.location_id ?? "";
        document.getElementById("mCountry").value = row.country ?? "India";
        document.getElementById("mState").value = row.state ?? "";
        document.getElementById("mStateCode").value = row.stateCode ?? row.state_code ?? "";
        document.getElementById("mDistrict").value = row.district ?? "";
        document.getElementById("mDistrictCode").value = row.districtCode ?? row.district_code ?? "";
        document.getElementById("mCity").value = row.city ?? "";
        document.getElementById("mPincode").value = row.pincode ?? "";
        document.getElementById("mLocalArea").value = row.localArea ?? row.local_area ?? "";
        const active = (row.isActive ?? row.is_active) === 1 || String(row.status).toLowerCase() === "active";
        document.getElementById("mLocationStatus").value = active ? "1" : "0";
        if (modal) modal.style.display = "flex";
    }

    addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const city = cityInput?.value.trim() || "";
        const state = stateInput?.value.trim() || "";
        const localArea = areaInput?.value.trim() || "";
        if (!city && !state && !localArea) {
            showMsg("Enter at least City, State, or Local Area.", true);
            return;
        }
        const payload = {
            country: countryInput?.value.trim() || "India",
            state,
            stateCode: stateCodeInput?.value.trim() || "",
            district: districtInput?.value.trim() || "",
            districtCode: districtCodeInput?.value.trim() || "",
            city,
            pincode: pincodeInput?.value.trim() || "",
            localArea,
            isActive: Number(statusSelect?.value ?? 1)
        };
        const res = await fetch("/api/locations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showMsg(data.message || "Failed to save location.", true);
            return;
        }
        showMsg(`Location saved (ID: ${data.locationId ?? ""}).`);
        stateInput.value = "";
        stateCodeInput.value = "";
        districtInput.value = "";
        districtCodeInput.value = "";
        cityInput.value = "";
        pincodeInput.value = "";
        areaInput.value = "";
        statusSelect.value = "1";
    });

    editForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("mLocationId").value;
        if (!id) return;

        const payload = {
            country: document.getElementById("mCountry").value.trim() || "India",
            state: document.getElementById("mState").value.trim(),
            stateCode: document.getElementById("mStateCode").value.trim(),
            district: document.getElementById("mDistrict").value.trim(),
            districtCode: document.getElementById("mDistrictCode").value.trim(),
            city: document.getElementById("mCity").value.trim(),
            pincode: document.getElementById("mPincode").value.trim(),
            localArea: document.getElementById("mLocalArea").value.trim(),
            isActive: Number(document.getElementById("mLocationStatus").value)
        };

        const res = await fetch(`/api/locations/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            if (modal) modal.style.display = "none";
            await fetchLocations({ showNotice: false });
        }
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".loc-btn-sm.edit");
        if (editBtn) {
            const locId = String(editBtn.dataset.locationId || "").trim();
            const row = locationsCache.find((r) => String(r?.locationId ?? r?.location_id ?? "").trim() === locId)
                || locationsCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".loc-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !confirm("Delete this location?")) return;
            const res = await fetch(`/api/locations/${encodeURIComponent(id)}`, {
                method: "DELETE",
                credentials: "same-origin"
            });
            if (res.ok) await fetchLocations({ showNotice: false });
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (countryInput) countryInput.value = "India";
        if (stateInput) stateInput.value = "";
        if (stateCodeInput) stateCodeInput.value = "";
        if (districtInput) districtInput.value = "";
        if (districtCodeInput) districtCodeInput.value = "";
        if (cityInput) cityInput.value = "";
        if (pincodeInput) pincodeInput.value = "";
        if (areaInput) areaInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", () => fetchLocations({ showNotice: true }));
    resetFilterBtn?.addEventListener("click", () => {
        if (searchCityEl) searchCityEl.value = "";
        if (searchStateEl) searchStateEl.value = "";
        if (searchPincodeEl) searchPincodeEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchLocations({ showNotice: true });
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });
})();
