(() => {
    const modeAddBtn = document.getElementById("brdModeAddBtn");
    const modeUpdateBtn = document.getElementById("brdModeUpdateBtn");
    const addCard = document.getElementById("brdAddCard");
    const updateSection = document.getElementById("brdUpdateSection");

    const addForm = document.getElementById("brdAddForm");
    const nameInput = document.getElementById("brdNameInput");
    const codeInput = document.getElementById("brdCodeInput");
    const statusSelect = document.getElementById("brdStatusSelect");
    const clearBtn = document.getElementById("brdClearBtn");
    const msgEl = document.getElementById("brdMsg");

    const searchNameEl = document.getElementById("brdSearchName");
    const searchCodeEl = document.getElementById("brdSearchCode");
    const searchStatusEl = document.getElementById("brdSearchStatus");
    const reloadBtn = document.getElementById("brdReloadBtn");
    const resetFilterBtn = document.getElementById("brdResetFilterBtn");
    const tableEl = document.getElementById("brdUpdateTable");
    const tbody = document.getElementById("brdUpdateTableBody");
    const pagerEl = document.getElementById("brdBatchPager");

    const modal = document.getElementById("brdEditModal");
    const editForm = document.getElementById("brdEditForm");
    const closeModalBtn = document.getElementById("brdCloseModalBtn");
    const cancelModalBtn = document.getElementById("mBrandCancelBtn");

    const common = window.CmartCommon || window;
    const escapeHtml = common.escapeHtml;
    const attachTableSortAndPagination = common.attachTableSortAndPagination;
    const handlePayloadNotice = common.handlePayloadNotice;
    const fetchJsonSafe = common.fetchJsonSafe;
    const notifyAlert = common.notifyAlert || ((msg) => window.alert(msg));
    const showWaitingCircle = common.showWaitingCircle || (() => {});
    const hideWaitingCircle = common.hideWaitingCircle || (() => {});

    let brandsCache = [];
    let brdTableCtrl = null;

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
            fetchBrands({ showNotice: true });
        }
    }

    function normalizeBrandRow(r) {
        const activeVal = r?.isActive ?? r?.is_active;
        const active = activeVal === 1 || String(r?.status ?? "").toLowerCase() === "active";
        return {
            raw: r,
            brandId: Number(r?.brandId ?? r?.brand_id ?? 0),
            brandCode: String(r?.brandCode ?? r?.brand_code ?? ""),
            brandName: String(r?.brandName ?? r?.brand_name ?? ""),
            isActive: active ? 1 : 0,
            status: active ? "Active" : "Inactive",
            createdBy: String(r?.createdByName ?? r?.createdBy ?? ""),
            createdAt: String(r?.createdAt ?? r?.created_at ?? "")
        };
    }

    function renderBrandRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(r.brandId)}</td>
            <td>${escapeHtml(r.brandCode)}</td>
            <td>${escapeHtml(r.brandName)}</td>
            <td><span class="${r.isActive === 1 ? "brd-badge-active" : "brd-badge-inactive"}">${escapeHtml(r.status)}</span></td>
            <td>${escapeHtml(r.createdBy)}</td>
            <td>${escapeHtml(r.createdAt)}</td>
            <td>
                <button type="button" class="brd-btn-sm edit" data-brand-id="${escapeHtml(r.brandId)}" data-idx="${idx}">Edit</button>
                <button type="button" class="brd-btn-sm del" data-id="${escapeHtml(r.brandId)}">Delete</button>
            </td>
        `;
        return tr;
    }

    function renderTable(rows) {
        if (!tableEl || !tbody) return;
        const normalized = Array.isArray(rows) ? rows.map(normalizeBrandRow) : [];

        if (typeof attachTableSortAndPagination === "function") {
            if (!brdTableCtrl) {
                brdTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "brandId",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="7">No brands found.</td></tr>`,
                    renderRow: renderBrandRow
                });
            } else {
                brdTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="7">No brands found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, idx) => renderBrandRow(r, idx).outerHTML).join("");
    }

    async function fetchBrands({ showNotice = true } = {}) {
        showWaitingCircle("Loading brands...");
        try {
            const qs = new URLSearchParams();
            if (searchNameEl?.value.trim()) qs.set("brandName", searchNameEl.value.trim());
            if (searchCodeEl?.value.trim()) qs.set("brandCode", searchCodeEl.value.trim());
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

            const url = qs.toString() ? `/api/brands?${qs.toString()}` : "/api/brands";
            const { res, data } = await fetchJsonSafe(url);
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            hideWaitingCircle();

            if (showNotice && typeof handlePayloadNotice === "function") {
                await handlePayloadNotice(data, "Result Limit Notice");
            }

            brandsCache = res.ok
                ? (Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []))
                : [];
            renderTable(brandsCache);
        } catch (err) {
            hideWaitingCircle();
            console.error("Failed to fetch brands:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="7">Failed to load brands.</td></tr>`;
        } finally {
            hideWaitingCircle();
        }
    }

    function openEditModal(row) {
        document.getElementById("mBrandId").value = row.brandId ?? row.brand_id ?? "";
        document.getElementById("mBrandCode").value = row.brandCode ?? row.brand_code ?? "";
        document.getElementById("mBrandName").value = row.brandName ?? row.brand_name ?? "";
        const active = (row.isActive ?? row.is_active) === 1 || String(row.status).toLowerCase() === "active";
        document.getElementById("mBrandStatus").value = active ? "1" : "0";
        if (modal) modal.style.display = "flex";
    }

    addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const brandName = nameInput?.value.trim() || "";
        if (!brandName) {
            showMsg("Brand name is required.", true);
            return;
        }
        const payload = {
            brandName,
            brandCode: codeInput?.value.trim() || "",
            isActive: Number(statusSelect?.value ?? 1)
        };
        const { res, data } = await fetchJsonSafe("/api/brands", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            showMsg(data?.message || "Failed to save brand.", true);
            return;
        }
        showMsg(`Brand saved (${data?.brandCode || ""}).`);
        nameInput.value = "";
        codeInput.value = "";
        statusSelect.value = "1";
    });

    editForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("mBrandId").value;
        const brandName = document.getElementById("mBrandName").value.trim();
        if (!id || !brandName) return;

        const payload = {
            brandName,
            brandCode: document.getElementById("mBrandCode").value.trim(),
            isActive: Number(document.getElementById("mBrandStatus").value)
        };

        const { res, data } = await fetchJsonSafe(`/api/brands/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            if (modal) modal.style.display = "none";
            await fetchBrands({ showNotice: false });
        } else {
            await notifyAlert(data?.message || "Failed to update brand.", "error", "Update Failed");
        }
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".brd-btn-sm.edit");
        if (editBtn) {
            const brdId = String(editBtn.dataset.brandId || "").trim();
            const row = brandsCache.find((r) => String(r?.brandId ?? r?.brand_id ?? "").trim() === brdId)
                || brandsCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".brd-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !window.confirm("Delete this brand?")) return;
            const { res, data } = await fetchJsonSafe(`/api/brands/${encodeURIComponent(id)}`, {
                method: "DELETE"
            });
            if (res.ok) {
                await fetchBrands({ showNotice: false });
            } else {
                await notifyAlert(data?.message || "Failed to delete brand.", "error", "Delete Failed");
            }
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (codeInput) codeInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", () => fetchBrands({ showNotice: true }));
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchCodeEl) searchCodeEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchBrands({ showNotice: true });
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });
})();