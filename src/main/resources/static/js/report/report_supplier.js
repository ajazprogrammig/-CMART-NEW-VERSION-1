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
    const tbody = document.getElementById("supReportTableBody");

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
            const data = res.ok ? await res.json().catch(() => []) : [];
            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderRows(rows);
        } catch (err) {
            console.error("Supplier report load failed:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="11">Failed to load suppliers.</td></tr>`;
        }
    }

    function renderRows(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="11">No supplier records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, i) => {
            const id = r.supplierId ?? r.supplier_id ?? "";
            const code = r.supplierCode ?? r.supplier_code ?? "";
            const name = r.supplierName ?? r.supplier_name ?? "";
            const contact = r.contactPerson ?? r.contact_person ?? "";
            const mobile = r.mobile ?? "";
            const email = r.email ?? "";
            const locLabel = r.locationLabel ?? r.locationId ?? r.location_id ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            const createdBy = r.createdByName ?? r.createdBy ?? "";
            const createdAt = r.createdAt ?? r.created_at ?? "";
            return `
                <tr>
                    <td class="num-col">${i + 1}</td>
                    <td>${id}</td>
                    <td>${code}</td>
                    <td>${name}</td>
                    <td>${contact}</td>
                    <td>${mobile}</td>
                    <td>${email}</td>
                    <td>${locLabel}</td>
                    <td><span class="${active ? "sup-badge-active" : "sup-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>${createdBy}</td>
                    <td>${createdAt}</td>
                </tr>`;
        }).join("");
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

    document.getElementById("supRepLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadReport();
})();
