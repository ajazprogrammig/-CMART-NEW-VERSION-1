(() => {
    const nameEl = document.getElementById("repSupplierName");
    const codeEl = document.getElementById("repSupplierCode");
    const mobileEl = document.getElementById("repMobile");
    const emailEl = document.getElementById("repEmail");
    const statusEl = document.getElementById("repStatus");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tableEl = document.getElementById("supReportTable");
    const tbody = document.getElementById("supReportTableBody");
    const pagerEl = document.getElementById("supReportPager");

    const esc = typeof escapeHtml === "function"
        ? escapeHtml
        : (v) => String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

    let supTableCtrl = null;

    function normalizeRow(r) {
        const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
        return {
            supplierId: r.supplierId ?? r.supplier_id ?? "",
            supplierCode: r.supplierCode ?? r.supplier_code ?? "",
            supplierName: r.supplierName ?? r.supplier_name ?? "",
            contactPerson: r.contactPerson ?? r.contact_person ?? "",
            mobile: r.mobile ?? "",
            email: r.email ?? "",
            locationLabel: r.locationLabel ?? r.locationId ?? r.location_id ?? "",
            active,
            status: active ? "Active" : "Inactive",
            createdByName: r.createdByName ?? r.createdBy ?? "",
            createdAt: r.createdAt ?? r.created_at ?? ""
        };
    }

    function renderRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="num-col">${idx + 1}</td>
            <td>${esc(r.supplierId)}</td>
            <td>${esc(r.supplierCode)}</td>
            <td>${esc(r.supplierName)}</td>
            <td>${esc(r.contactPerson)}</td>
            <td>${esc(r.mobile)}</td>
            <td>${esc(r.email)}</td>
            <td>${esc(r.locationLabel)}</td>
            <td><span class="${r.active ? "sup-badge-active" : "sup-badge-inactive"}">${r.status}</span></td>
            <td>${esc(r.createdByName)}</td>
            <td>${esc(r.createdAt)}</td>
        `;
        return tr;
    }

    function renderRows(rows) {
        const normalized = Array.isArray(rows) ? rows.map(normalizeRow) : [];
        if (!tableEl || !tbody) return;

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
                    emptyHtml: `<tr><td colspan="11">No supplier records found.</td></tr>`,
                    renderRow
                });
            } else {
                supTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="11">No supplier records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, i) => renderRow(r, i).outerHTML).join("");
    }

    async function loadReport() {
        try {
            const qs = new URLSearchParams();
            if (nameEl?.value.trim()) qs.set("supplierName", nameEl.value.trim());
            if (codeEl?.value.trim()) qs.set("supplierCode", codeEl.value.trim());
            if (mobileEl?.value.trim()) qs.set("mobile", mobileEl.value.trim());
            if (emailEl?.value.trim()) qs.set("email", emailEl.value.trim());
            if (statusEl?.value) qs.set("status", statusEl.value);
            if (fromEl?.value) qs.set("fromDate", fromEl.value);
            if (toEl?.value) qs.set("toDate", toEl.value);

            const url = qs.toString() ? `/api/suppliers?${qs.toString()}` : "/api/suppliers";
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
            console.error("Supplier report load failed:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="11">Failed to load suppliers.</td></tr>`;
        }
    }

    searchBtn?.addEventListener("click", loadReport);
    resetBtn?.addEventListener("click", () => {
        if (nameEl) nameEl.value = "";
        if (codeEl) codeEl.value = "";
        if (mobileEl) mobileEl.value = "";
        if (emailEl) emailEl.value = "";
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
