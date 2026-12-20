(() => {
    const nameEl = document.getElementById("repBrandName");
    const codeEl = document.getElementById("repBrandCode");
    const statusEl = document.getElementById("repBrandStatus");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tbody = document.getElementById("brdReportTableBody");

    async function loadReport() {
        const qs = new URLSearchParams();
        if (nameEl?.value.trim()) qs.set("brandName", nameEl.value.trim());
        if (codeEl?.value.trim()) qs.set("brandCode", codeEl.value.trim());
        if (statusEl?.value) qs.set("status", statusEl.value);
        if (fromEl?.value) qs.set("fromDate", fromEl.value);
        if (toEl?.value) qs.set("toDate", toEl.value);

        const url = qs.toString() ? `/api/brands?${qs.toString()}` : "/api/brands";
        const res = await fetch(url, { credentials: "same-origin" });
        const data = res.ok ? await res.json().catch(() => []) : [];
        const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
        renderRows(rows);
    }

    function renderRows(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="9">No brand records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, i) => {
            const id = r.brandId ?? r.brand_id ?? "";
            const code = r.brandCode ?? r.brand_code ?? "";
            const name = r.brandName ?? r.brand_name ?? "";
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
                    <td><span class="${active ? "brd-badge-active" : "brd-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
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

    document.getElementById("brdRepLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadReport();
})();
