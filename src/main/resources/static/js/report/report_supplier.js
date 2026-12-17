(() => {
    const tbody = document.getElementById("repSupTableBody");
    if (!tbody) return;

    function escapeHtml(val) {
        return String(val ?? "N/A")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function renderRows(rows) {
        const list = Array.isArray(rows) ? rows : [];
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10">No suppliers found.</td></tr>`;
            return;
        }

        tbody.innerHTML = list.map((r) => `
            <tr>
                <td>${escapeHtml(r.supplierName ?? r.nam)}</td>
                <td>${escapeHtml(r.contactPerson ?? r.contact)}</td>
                <td>${escapeHtml(r.mobile)}</td>
                <td>${escapeHtml(r.email)}</td>
                <td>${escapeHtml(r.location)}</td>
                <td>${escapeHtml(r.status)}</td>
                <td>${escapeHtml(r.createdBy)}</td>
                <td>${escapeHtml(r.createdTime)}</td>
                <td>${escapeHtml(r.updatedBy)}</td>
                <td>${escapeHtml(r.updatedTime)}</td>
            </tr>
        `).join("");
    }

    async function loadSuppliersReport() {
        console.log("SUPPLIER_REPORT_REQUEST => GET /api/suppliers");
        try {
            const res = await fetch("/api/suppliers", {
                method: "GET",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            });

            const rawText = await res.text();
            let parsed = rawText;
            try {
                parsed = rawText ? JSON.parse(rawText) : [];
            } catch (_) {}

            console.log("SUPPLIER_REPORT_RESPONSE (status " + res.status + ") =>", parsed);

            if (!res.ok) {
                tbody.innerHTML = `<tr><td colspan="10">Failed to load suppliers (${res.status}).</td></tr>`;
                return;
            }

            const rows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.data) ? parsed.data : []);
            renderRows(rows);
        } catch (err) {
            console.error("SUPPLIER_REPORT_ERROR =>", err);
            tbody.innerHTML = `<tr><td colspan="10">Error loading suppliers.</td></tr>`;
        }
    }

    loadSuppliersReport();
})();