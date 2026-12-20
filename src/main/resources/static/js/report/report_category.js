(() => {
    const nameEl = document.getElementById("repCategoryName");
    const codeEl = document.getElementById("repCategoryCode");
    const statusEl = document.getElementById("repCategoryStatus");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tbody = document.getElementById("catReportTableBody");

    async function loadReport() {
        try {
            const qs = new URLSearchParams();
            if (nameEl?.value.trim()) qs.set("categoryName", nameEl.value.trim());
            if (codeEl?.value.trim()) qs.set("categoryCode", codeEl.value.trim());
            if (statusEl?.value) qs.set("status", statusEl.value);
            if (fromEl?.value) qs.set("fromDate", fromEl.value);
            if (toEl?.value) qs.set("toDate", toEl.value);

            const url = qs.toString() ? `/api/categories?${qs.toString()}` : "/api/categories";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json().catch(() => []) : [];
            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderRows(rows);
        } catch (err) {
            console.error("Category report load failed:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="9">Failed to load categories.</td></tr>`;
        }
    }

    function renderRows(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="9">No category records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, i) => {
            const id = r.categoryId ?? r.category_id ?? "";
            const code = r.categoryCode ?? r.category_code ?? "";
            const name = r.categoryName ?? r.category_name ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            const createdBy = r.createdByName ?? r.createdBy ?? "";
            const createdAt = r.createdAt ?? r.created_at ?? "";
            const updatedBy = r.updatedByName ?? r.updatedBy ?? "";
            const updatedAt = r.updatedAt ?? r.updated_at ?? "";
            return `
                <tr>
                    <td class="num-col">${i + 1}</td>
                    <td>${id}</td>
                    <td>${code}</td>
                    <td>${name}</td>
                    <td><span class="${active ? "cat-badge-active" : "cat-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>${createdBy}</td>
                    <td>${createdAt}</td>
                    <td>${updatedBy}</td>
                    <td>${updatedAt}</td>
                </tr>`;
        }).join("");
    }

    searchBtn?.addEventListener("click", loadReport);
    resetBtn?.addEventListener("click", () => {
        if (nameEl) nameEl.value = "";
        if (codeEl) codeEl.value = "";
        if (statusEl) statusEl.value = "";
        if (fromEl) fromEl.value = "";
        if (toEl) toEl.value = "";
        loadReport();
    });
    printBtn?.addEventListener("click", () => window.print());

    document.getElementById("catRepLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadReport();
})();
