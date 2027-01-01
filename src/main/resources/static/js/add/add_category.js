(() => {
    const modeAddBtn = document.getElementById("catModeAddBtn");
    const modeUpdateBtn = document.getElementById("catModeUpdateBtn");
    const addCard = document.getElementById("catAddCard");
    const updateSection = document.getElementById("catUpdateSection");

    const addForm = document.getElementById("catAddForm");
    const nameInput = document.getElementById("catNameInput");
    const codeInput = document.getElementById("catCodeInput");
    const statusSelect = document.getElementById("catStatusSelect");
    const clearBtn = document.getElementById("catClearBtn");
    const msgEl = document.getElementById("catMsg");

    const searchNameEl = document.getElementById("catSearchName");
    const searchCodeEl = document.getElementById("catSearchCode");
    const searchStatusEl = document.getElementById("catSearchStatus");
    const reloadBtn = document.getElementById("catReloadBtn");
    const resetFilterBtn = document.getElementById("catResetFilterBtn");
    const tableEl = document.getElementById("catUpdateTable");
    const tbody = document.getElementById("catUpdateTableBody");
    const pagerEl = document.getElementById("catBatchPager");

    const modal = document.getElementById("catEditModal");
    const editForm = document.getElementById("catEditForm");
    const closeModalBtn = document.getElementById("catCloseModalBtn");
    const cancelModalBtn = document.getElementById("mCategoryCancelBtn");

    const common = window.CmartCommon || window;
    const escapeHtml = common.escapeHtml;
    const attachTableSortAndPagination = common.attachTableSortAndPagination;
    const handlePayloadNotice = common.handlePayloadNotice;
    const fetchJsonSafe = common.fetchJsonSafe;
    const notifyAlert = common.notifyAlert || ((msg) => window.alert(msg));
    const showWaitingCircle = common.showWaitingCircle || (() => {});
    const hideWaitingCircle = common.hideWaitingCircle || (() => {});

    let categoriesCache = [];
    let catTableCtrl = null;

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
            fetchCategories({ showNotice: true });
        }
    }

    function normalizeCategoryRow(r) {
        const activeVal = r?.isActive ?? r?.is_active;
        const active = activeVal === 1 || String(r?.status ?? "").toLowerCase() === "active";
        return {
            raw: r,
            categoryId: Number(r?.categoryId ?? r?.category_id ?? 0),
            categoryCode: String(r?.categoryCode ?? r?.category_code ?? ""),
            categoryName: String(r?.categoryName ?? r?.category_name ?? ""),
            isActive: active ? 1 : 0,
            status: active ? "Active" : "Inactive",
            createdBy: String(r?.createdByName ?? r?.createdBy ?? ""),
            createdAt: String(r?.createdAt ?? r?.created_at ?? "")
        };
    }

    function renderCategoryRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(r.categoryId)}</td>
            <td>${escapeHtml(r.categoryCode)}</td>
            <td>${escapeHtml(r.categoryName)}</td>
            <td><span class="${r.isActive === 1 ? "cat-badge-active" : "cat-badge-inactive"}">${escapeHtml(r.status)}</span></td>
            <td>${escapeHtml(r.createdBy)}</td>
            <td>${escapeHtml(r.createdAt)}</td>
            <td>
                <button type="button" class="cat-btn-sm edit" data-category-id="${escapeHtml(r.categoryId)}" data-idx="${idx}">Edit</button>
                <button type="button" class="cat-btn-sm del" data-id="${escapeHtml(r.categoryId)}">Delete</button>
            </td>
        `;
        return tr;
    }

    function renderTable(rows) {
        if (!tableEl || !tbody) return;
        const normalized = Array.isArray(rows) ? rows.map(normalizeCategoryRow) : [];

        if (typeof attachTableSortAndPagination === "function") {
            if (!catTableCtrl) {
                catTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "categoryId",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="7">No categories found.</td></tr>`,
                    renderRow: renderCategoryRow
                });
            } else {
                catTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="7">No categories found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, idx) => renderCategoryRow(r, idx).outerHTML).join("");
    }

    async function fetchCategories({ showNotice = true } = {}) {
        showWaitingCircle("Loading categories...");
        try {
            const qs = new URLSearchParams();
            if (searchNameEl?.value.trim()) qs.set("categoryName", searchNameEl.value.trim());
            if (searchCodeEl?.value.trim()) qs.set("categoryCode", searchCodeEl.value.trim());
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

            const url = qs.toString() ? `/api/categories?${qs.toString()}` : "/api/categories";
            const { res, data } = await fetchJsonSafe(url);
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            hideWaitingCircle();

            if (showNotice && typeof handlePayloadNotice === "function") {
                await handlePayloadNotice(data, "Result Limit Notice");
            }

            categoriesCache = res.ok
                ? (Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []))
                : [];
            renderTable(categoriesCache);
        } catch (err) {
            hideWaitingCircle();
            console.error("Failed to fetch categories:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="7">Failed to load categories.</td></tr>`;
        } finally {
            hideWaitingCircle();
        }
    }

    function openEditModal(row) {
        document.getElementById("mCategoryId").value = row.categoryId ?? row.category_id ?? "";
        document.getElementById("mCategoryCode").value = row.categoryCode ?? row.category_code ?? "";
        document.getElementById("mCategoryName").value = row.categoryName ?? row.category_name ?? "";
        const active = (row.isActive ?? row.is_active) === 1 || String(row.status).toLowerCase() === "active";
        document.getElementById("mCategoryStatus").value = active ? "1" : "0";
        if (modal) modal.style.display = "flex";
    }

    addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const categoryName = nameInput?.value.trim() || "";
        if (!categoryName) {
            showMsg("Category name is required.", true);
            return;
        }
        const payload = {
            categoryName,
            categoryCode: codeInput?.value.trim() || "",
            isActive: Number(statusSelect?.value ?? 1)
        };
        const { res, data } = await fetchJsonSafe("/api/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            showMsg(data?.message || "Failed to save category.", true);
            return;
        }
        showMsg(`Category saved (${data?.categoryCode || ""}).`);
        nameInput.value = "";
        codeInput.value = "";
        statusSelect.value = "1";
    });

    editForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("mCategoryId").value;
        const categoryName = document.getElementById("mCategoryName").value.trim();
        if (!id || !categoryName) return;

        const payload = {
            categoryName,
            categoryCode: document.getElementById("mCategoryCode").value.trim(),
            isActive: Number(document.getElementById("mCategoryStatus").value)
        };

        const { res, data } = await fetchJsonSafe(`/api/categories/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            if (modal) modal.style.display = "none";
            await fetchCategories({ showNotice: false });
        } else {
            await notifyAlert(data?.message || "Failed to update category.", "error", "Update Failed");
        }
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".cat-btn-sm.edit");
        if (editBtn) {
            const catId = String(editBtn.dataset.categoryId || "").trim();
            const row = categoriesCache.find((r) => String(r?.categoryId ?? r?.category_id ?? "").trim() === catId)
                || categoriesCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".cat-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !window.confirm("Delete this category?")) return;
            const { res, data } = await fetchJsonSafe(`/api/categories/${encodeURIComponent(id)}`, {
                method: "DELETE"
            });
            if (res.ok) {
                await fetchCategories({ showNotice: false });
            } else {
                await notifyAlert(data?.message || "Failed to delete category.", "error", "Delete Failed");
            }
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (codeInput) codeInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", () => fetchCategories({ showNotice: true }));
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchCodeEl) searchCodeEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchCategories({ showNotice: true });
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
