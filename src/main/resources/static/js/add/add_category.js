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
    const tbody = document.getElementById("catUpdateTableBody");

    const modal = document.getElementById("catEditModal");
    const editForm = document.getElementById("catEditForm");
    const closeModalBtn = document.getElementById("catCloseModalBtn");
    const cancelModalBtn = document.getElementById("mCategoryCancelBtn");

    let categoriesCache = [];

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
            fetchCategories();
        }
    }

    async function fetchCategories() {
        try {
            const qs = new URLSearchParams();
            if (searchNameEl?.value.trim()) qs.set("categoryName", searchNameEl.value.trim());
            if (searchCodeEl?.value.trim()) qs.set("categoryCode", searchCodeEl.value.trim());
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

            const url = qs.toString() ? `/api/categories?${qs.toString()}` : "/api/categories";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json().catch(() => []) : [];
            categoriesCache = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderTable(categoriesCache);
        } catch (err) {
            console.error("Failed to fetch categories:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="7">Failed to load categories.</td></tr>`;
        }
    }

    function renderTable(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="7">No categories found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, idx) => {
            const id = r.categoryId ?? r.category_id ?? "";
            const code = r.categoryCode ?? r.category_code ?? "";
            const name = r.categoryName ?? r.category_name ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            const createdBy = r.createdByName ?? r.createdBy ?? "";
            const createdAt = r.createdAt ?? r.created_at ?? "";
            return `
                <tr>
                    <td>${id}</td>
                    <td>${code}</td>
                    <td>${name}</td>
                    <td><span class="${active ? "cat-badge-active" : "cat-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>${createdBy}</td>
                    <td>${createdAt}</td>
                    <td>
                        <button type="button" class="cat-btn-sm edit" data-idx="${idx}">Edit</button>
                        <button type="button" class="cat-btn-sm del" data-id="${id}">Delete</button>
                    </td>
                </tr>`;
        }).join("");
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
        const res = await fetch("/api/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showMsg(data.message || "Failed to save category.", true);
            return;
        }
        showMsg(`Category saved (${data.categoryCode || ""}).`);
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

        const res = await fetch(`/api/categories/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            if (modal) modal.style.display = "none";
            await fetchCategories();
        }
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".cat-btn-sm.edit");
        if (editBtn) {
            const row = categoriesCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".cat-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !confirm("Delete this category?")) return;
            const res = await fetch(`/api/categories/${encodeURIComponent(id)}`, {
                method: "DELETE",
                credentials: "same-origin"
            });
            if (res.ok) await fetchCategories();
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (codeInput) codeInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", fetchCategories);
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchCodeEl) searchCodeEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchCategories();
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("catLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    fetchCategories();
})();
