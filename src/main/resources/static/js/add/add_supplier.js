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
    const tbody = document.getElementById("supUpdateTableBody");

    const modal = document.getElementById("supEditModal");
    const editForm = document.getElementById("supEditForm");
    const closeModalBtn = document.getElementById("supCloseModalBtn");
    const cancelModalBtn = document.getElementById("mSupplierCancelBtn");

    let suppliersCache = [];
    let locationsCache = [];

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
            fetchSuppliers();
        }
    }

    function populateLocations() {
        const html = locationsCache.length
            ? locationsCache.map((l) => {
                const id = l.locationId ?? l.location_id ?? "";
                const label = [l.localArea, l.city, l.district, l.state, l.pincode].filter(Boolean).join(", ") || `Location #${id}`;
                return `<option value="${id}">${label}</option>`;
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

    async function fetchSuppliers() {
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
            const data = res.ok ? await res.json().catch(() => []) : [];
            suppliersCache = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderTable(suppliersCache);
        } catch (err) {
            console.error("Failed to fetch suppliers:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="8">Failed to load suppliers.</td></tr>`;
        }
    }

    function renderTable(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="8">No suppliers found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, idx) => {
            const id = r.supplierId ?? r.supplier_id ?? "";
            const code = r.supplierCode ?? r.supplier_code ?? "";
            const name = r.supplierName ?? r.supplier_name ?? "";
            const contact = r.contactPerson ?? r.contact_person ?? "";
            const mobile = r.mobile ?? "";
            const locLabel = r.locationLabel ?? r.locationId ?? r.location_id ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            return `
                <tr>
                    <td>${id}</td>
                    <td>${code}</td>
                    <td>${name}</td>
                    <td>${contact}</td>
                    <td>${mobile}</td>
                    <td>${locLabel}</td>
                    <td><span class="${active ? "sup-badge-active" : "sup-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>
                        <button type="button" class="sup-btn-sm edit" data-idx="${idx}">Edit</button>
                        <button type="button" class="sup-btn-sm del" data-id="${id}">Delete</button>
                    </td>
                </tr>`;
        }).join("");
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
            await fetchSuppliers();
        }
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".sup-btn-sm.edit");
        if (editBtn) {
            const row = suppliersCache[Number(editBtn.dataset.idx)];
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
            if (res.ok) await fetchSuppliers();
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

    reloadBtn?.addEventListener("click", fetchSuppliers);
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchCodeEl) searchCodeEl.value = "";
        if (searchMobileEl) searchMobileEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchSuppliers();
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("supLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadLocations();
    fetchSuppliers();
})();
