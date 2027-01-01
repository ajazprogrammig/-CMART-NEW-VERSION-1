(() => {
    const modeAddBtn = document.getElementById("supModeAddBtn");
    const modeUpdateBtn = document.getElementById("supModeUpdateBtn");
    const addCard = document.getElementById("supAddCard");
    const updateSection = document.getElementById("supUpdateSection");

    const addForm = document.getElementById("supAddForm");
    const nameInput = document.getElementById("supNameInput");
    const codeInput = document.getElementById("supCodeInput");
    const contactInput = document.getElementById("supContactInput");
    const mobileInput = document.getElementById("supMobileInput");
    const emailInput = document.getElementById("supEmailInput");
    const locationSelect = document.getElementById("supLocationSelect");
    const statusSelect = document.getElementById("supStatusSelect");
    const clearBtn = document.getElementById("supClearBtn");
    const msgEl = document.getElementById("supMsg");

    const searchNameEl = document.getElementById("supSearchName");
    const searchCodeEl = document.getElementById("supSearchCode");
    const searchMobileEl = document.getElementById("supSearchMobile");
    const searchStatusEl = document.getElementById("supSearchStatus");
    const reloadBtn = document.getElementById("supReloadBtn");
    const resetFilterBtn = document.getElementById("supResetFilterBtn");
    const tableEl = document.getElementById("supUpdateTable");
    const tbody = document.getElementById("supUpdateTableBody");
    const pagerEl = document.getElementById("supBatchPager");

    const modal = document.getElementById("supEditModal");
    const editForm = document.getElementById("supEditForm");
    const closeModalBtn = document.getElementById("supCloseModalBtn");
    const cancelModalBtn = document.getElementById("mSupplierCancelBtn");

    const common = window.CmartCommon || window;
    const escapeHtml = common.escapeHtml;
    const attachTableSortAndPagination = common.attachTableSortAndPagination;
    const handlePayloadNotice = common.handlePayloadNotice;
    const showWaitingCircle = common.showWaitingCircle || (() => {});
    const hideWaitingCircle = common.hideWaitingCircle || (() => {});

    let suppliersCache = [];
    let locationsCache = [];
    let supTableCtrl = null;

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
            fetchSuppliers({ showNotice: true });
        }
    }

    function populateLocations() {
        const html = locationsCache.length
            ? locationsCache.map((l) => {
                const id = l.locationId ?? l.location_id ?? "";
                const label = [l.localArea, l.city, l.district, l.state, l.pincode].filter(Boolean).join(", ") || `Location #${id}`;
                return `<option value="${escapeHtml(id)}">${escapeHtml(label)}</option>`;
            }).join("")
            : `<option value="1">Location #1</option>`;
        if (locationSelect) locationSelect.innerHTML = html;
        const mLoc = document.getElementById("mLocation");
        if (mLoc) mLoc.innerHTML = html;
    }

    async function loadLocations() {
        try {
            const res = await fetch("/api/locations", { credentials: "same-origin" });
            if (res.ok) {
                const data = await res.json().catch(() => []);
                locationsCache = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            }
        } catch (_) {
        }
        populateLocations();
    }

    function normalizeSupplierRow(r) {
        const activeVal = r?.isActive ?? r?.is_active;
        const active = activeVal === 1 || String(r?.status ?? "").toLowerCase() === "active";
        const id = Number(r?.supplierId ?? r?.supplier_id ?? 0);
        const locId = r?.locationId ?? r?.location_id ?? "";
        return {
            raw: r,
            supplierId: id,
            supplierCode: String(r?.supplierCode ?? r?.supplier_code ?? ""),
            supplierName: String(r?.supplierName ?? r?.supplier_name ?? ""),
            contactPerson: String(r?.contactPerson ?? r?.contact_person ?? ""),
            mobile: String(r?.mobile ?? ""),
            locationLabel: String(r?.locationLabel ?? locId),
            isActive: active ? 1 : 0,
            status: active ? "Active" : "Inactive"
        };
    }

    function renderSupplierRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(r.supplierId)}</td>
            <td>${escapeHtml(r.supplierCode)}</td>
            <td>${escapeHtml(r.supplierName)}</td>
            <td>${escapeHtml(r.contactPerson)}</td>
            <td>${escapeHtml(r.mobile)}</td>
            <td>${escapeHtml(r.locationLabel)}</td>
            <td><span class="${r.isActive === 1 ? "sup-badge-active" : "sup-badge-inactive"}">${escapeHtml(r.status)}</span></td>
            <td>
                <button type="button" class="sup-btn-sm edit" data-supplier-id="${escapeHtml(r.supplierId)}" data-idx="${idx}">Edit</button>
                <button type="button" class="sup-btn-sm del" data-id="${escapeHtml(r.supplierId)}">Delete</button>
            </td>
        `;
        return tr;
    }

    function renderTable(rows) {
        if (!tableEl || !tbody) return;
        const normalized = Array.isArray(rows) ? rows.map(normalizeSupplierRow) : [];

        if (typeof attachTableSortAndPagination === "function") {
            if (!supTableCtrl) {
                supTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "supplierId",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="8">No suppliers found.</td></tr>`,
                    renderRow: renderSupplierRow
                });
            } else {
                supTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="8">No suppliers found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, idx) => renderSupplierRow(r, idx).outerHTML).join("");
    }

    async function fetchSuppliers({ showNotice = true } = {}) {
        showWaitingCircle("Loading suppliers...");
        try {
            const qs = new URLSearchParams();
            if (searchNameEl?.value.trim()) qs.set("supplierName", searchNameEl.value.trim());
            if (searchCodeEl?.value.trim()) qs.set("supplierCode", searchCodeEl.value.trim());
            if (searchMobileEl?.value.trim()) qs.set("mobile", searchMobileEl.value.trim());
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

            const url = qs.toString() ? `/api/suppliers?${qs.toString()}` : "/api/suppliers";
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

            suppliersCache = res.ok
                ? (Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []))
                : [];
            renderTable(suppliersCache);
        } catch (err) {
            hideWaitingCircle();
            console.error("Failed to fetch suppliers:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="8">Failed to load suppliers.</td></tr>`;
        } finally {
            hideWaitingCircle();
        }
    }

    function openEditModal(row) {
        document.getElementById("mSupplierId").value = row.supplierId ?? row.supplier_id ?? "";
        document.getElementById("mSupplierCode").value = row.supplierCode ?? row.supplier_code ?? "";
        document.getElementById("mSupplierName").value = row.supplierName ?? row.supplier_name ?? "";
        document.getElementById("mContactPerson").value = row.contactPerson ?? row.contact_person ?? "";
        document.getElementById("mMobile").value = row.mobile ?? "";
        document.getElementById("mEmail").value = row.email ?? "";
        document.getElementById("mLocation").value = String(row.locationId ?? row.location_id ?? 1);
        const active = (row.isActive ?? row.is_active) === 1 || String(row.status).toLowerCase() === "active";
        document.getElementById("mSupplierStatus").value = active ? "1" : "0";
        if (modal) modal.style.display = "flex";
    }

    addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const supplierName = nameInput?.value.trim() || "";
        if (!supplierName) {
            showMsg("Supplier name is required.", true);
            return;
        }
        const payload = {
            supplierName,
            supplierCode: codeInput?.value.trim() || "",
            contactPerson: contactInput?.value.trim() || "",
            mobile: mobileInput?.value.trim() || "",
            email: emailInput?.value.trim() || "",
            locationId: Number(locationSelect?.value ?? 1),
            isActive: Number(statusSelect?.value ?? 1)
        };
        const res = await fetch("/api/suppliers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showMsg(data.message || "Failed to save supplier.", true);
            return;
        }
        showMsg(`Supplier saved (${data.supplierCode || ""}).`);
        nameInput.value = "";
        codeInput.value = "";
        contactInput.value = "";
        mobileInput.value = "";
        emailInput.value = "";
        statusSelect.value = "1";
    });

    editForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("mSupplierId").value;
        const supplierName = document.getElementById("mSupplierName").value.trim();
        if (!id || !supplierName) return;

        const payload = {
            supplierName,
            supplierCode: document.getElementById("mSupplierCode").value.trim(),
            contactPerson: document.getElementById("mContactPerson").value.trim(),
            mobile: document.getElementById("mMobile").value.trim(),
            email: document.getElementById("mEmail").value.trim(),
            locationId: Number(document.getElementById("mLocation").value),
            isActive: Number(document.getElementById("mSupplierStatus").value)
        };

        const res = await fetch(`/api/suppliers/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            if (modal) modal.style.display = "none";
            await fetchSuppliers({ showNotice: false });
        }
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".sup-btn-sm.edit");
        if (editBtn) {
            const supId = String(editBtn.dataset.supplierId || "").trim();
            const row = suppliersCache.find((r) => String(r?.supplierId ?? r?.supplier_id ?? "").trim() === supId)
                || suppliersCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".sup-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !confirm("Delete this supplier?")) return;
            const res = await fetch(`/api/suppliers/${encodeURIComponent(id)}`, {
                method: "DELETE",
                credentials: "same-origin"
            });
            if (res.ok) await fetchSuppliers({ showNotice: false });
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (codeInput) codeInput.value = "";
        if (contactInput) contactInput.value = "";
        if (mobileInput) mobileInput.value = "";
        if (emailInput) emailInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", () => fetchSuppliers({ showNotice: true }));
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchCodeEl) searchCodeEl.value = "";
        if (searchMobileEl) searchMobileEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchSuppliers({ showNotice: true });
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadLocations();
})();
