(() => {
    const nameEl = document.getElementById("repCategoryName");
    const codeEl = document.getElementById("repCategoryCode");
    const statusEl = document.getElementById("repCategoryStatus");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tableEl = document.getElementById("catReportTable");
    const tbody = document.getElementById("catReportTableBody");
    const pagerEl = document.getElementById("catReportPager");

    const esc = typeof escapeHtml === "function"
        ? escapeHtml
        : (v) => String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

    let catTableCtrl = null;

    function normalizeRow(r) {
        const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
        return {
            categoryId: r.categoryId ?? r.category_id ?? "",
            categoryCode: r.categoryCode ?? r.category_code ?? "",
            categoryName: r.categoryName ?? r.category_name ?? "",
            active,
            status: active ? "Active" : "Inactive",
            createdByName: r.createdByName ?? r.createdBy ?? "",
            createdAt: r.createdAt ?? r.created_at ?? "",
            updatedByName: r.updatedByName ?? r.updatedBy ?? "",
            updatedAt: r.updatedAt ?? r.updated_at ?? ""
        };
    }

    function renderRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="num-col">${idx + 1}</td>
            <td>${esc(r.categoryId)}</td>
            <td>${esc(r.categoryCode)}</td>
            <td>${esc(r.categoryName)}</td>
            <td><span class="${r.active ? "cat-badge-active" : "cat-badge-inactive"}">${r.status}</span></td>
            <td>${esc(r.createdByName)}</td>
            <td>${esc(r.createdAt)}</td>
            <td>${esc(r.updatedByName)}</td>
            <td>${esc(r.updatedAt)}</td>
        `;
        return tr;
    }

    function renderRows(rows) {
        const normalized = Array.isArray(rows) ? rows.map(normalizeRow) : [];
        if (!tableEl || !tbody) return;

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
                    emptyHtml: `<tr><td colspan="9">No category records found.</td></tr>`,
                    renderRow
                });
            } else {
                catTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="9">No category records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, i) => renderRow(r, i).outerHTML).join("");
    }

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
            const data = await res.json().catch(() => ({}));
            if (data && data.message && typeof myalert === "function") {
                await myalert({
                    title: data.truncated ? "Result Limit Notice" : "Notice",
                    message: data.message,
                    type: data.truncated ? "warning" : "info"
                });
            }
            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderRows(rows);
        } catch (err) {
            console.error("Category report load failed:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="9">Failed to load categories.</td></tr>`;
        }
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

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    loadReport();
})();
