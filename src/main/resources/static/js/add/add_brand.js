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
    const tbody = document.getElementById("brdUpdateTableBody");

    const modal = document.getElementById("brdEditModal");
    const editForm = document.getElementById("brdEditForm");
    const closeModalBtn = document.getElementById("brdCloseModalBtn");
    const cancelModalBtn = document.getElementById("mBrandCancelBtn");

    let brandsCache = [];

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
            fetchBrands();
        }
    }

    async function fetchBrands() {
        const qs = new URLSearchParams();
        if (searchNameEl?.value.trim()) qs.set("brandName", searchNameEl.value.trim());
        if (searchCodeEl?.value.trim()) qs.set("brandCode", searchCodeEl.value.trim());
        if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

        const url = qs.toString() ? `/api/brands?${qs.toString()}` : "/api/brands";
        const res = await fetch(url, { credentials: "same-origin" });
        const data = res.ok ? await res.json().catch(() => []) : [];
        brandsCache = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
        renderTable(brandsCache);
    }

    function renderTable(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="7">No brands found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, idx) => {
            const id = r.brandId ?? r.brand_id ?? "";
            const code = r.brandCode ?? r.brand_code ?? "";
            const name = r.brandName ?? r.brand_name ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            const createdBy = r.createdByName ?? r.createdBy ?? "";
            const createdAt = r.createdAt ?? r.created_at ?? "";
            return `
                <tr>
                    <td>${id}</td>
                    <td>${code}</td>
                    <td>${name}</td>
                    <td><span class="${active ? "brd-badge-active" : "brd-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>${createdBy}</td>
                    <td>${createdAt}</td>
                    <td>
                        <button type="button" class="brd-btn-sm edit" data-idx="${idx}">Edit</button>
                        <button type="button" class="brd-btn-sm del" data-id="${id}">Delete</button>
                    </td>
                </tr>`;
        }).join("");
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
        const res = await fetch("/api/brands", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showMsg(data.message || "Failed to save brand.", true);
            return;
        }
        showMsg(`Brand saved (${data.brandCode || ""}).`);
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

        const res = await fetch(`/api/brands/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            if (modal) modal.style.display = "none";
            await fetchBrands();
        }
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".brd-btn-sm.edit");
        if (editBtn) {
            const row = brandsCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".brd-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !confirm("Delete this brand?")) return;
            const res = await fetch(`/api/brands/${encodeURIComponent(id)}`, {
                method: "DELETE",
                credentials: "same-origin"
            });
            if (res.ok) await fetchBrands();
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (codeInput) codeInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", fetchBrands);
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchCodeEl) searchCodeEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchBrands();
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("brdLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    fetchBrands();
})();
