(() => {
    const nameEl = document.getElementById("repBrandName");
    const codeEl = document.getElementById("repBrandCode");
    const statusEl = document.getElementById("repBrandStatus");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tableEl = document.getElementById("brdReportTable");
    const tbody = document.getElementById("brdReportTableBody");
    const pagerEl = document.getElementById("brdReportPager");

    const esc = typeof escapeHtml === "function"
        ? escapeHtml
        : (v) => String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

    let brdTableCtrl = null;

    function normalizeRow(r) {
        const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
        return {
            brandId: r.brandId ?? r.brand_id ?? "",
            brandCode: r.brandCode ?? r.brand_code ?? "",
            brandName: r.brandName ?? r.brand_name ?? "",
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
            <td>${esc(r.brandId)}</td>
            <td>${esc(r.brandCode)}</td>
            <td>${esc(r.brandName)}</td>
            <td><span class="${r.active ? "brd-badge-active" : "brd-badge-inactive"}">${r.status}</span></td>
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
            if (!brdTableCtrl) {
                brdTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "brandId",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="9">No brand records found.</td></tr>`,
                    renderRow
                });
            } else {
                brdTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="9">No brand records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, i) => renderRow(r, i).outerHTML).join("");
    }

    async function loadReport() {
        try {
            const qs = new URLSearchParams();
            if (nameEl?.value.trim()) qs.set("brandName", nameEl.value.trim());
            if (codeEl?.value.trim()) qs.set("brandCode", codeEl.value.trim());
            if (statusEl?.value) qs.set("status", statusEl.value);
            if (fromEl?.value) qs.set("fromDate", fromEl.value);
            if (toEl?.value) qs.set("toDate", toEl.value);

            const url = qs.toString() ? `/api/brands?${qs.toString()}` : "/api/brands";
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
            console.error("Brand report load failed:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="9">Failed to load brands.</td></tr>`;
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
