function renderReportTable(container, data, columns = null) {
    console.log("test1");
    if (!container) return;

    const rows = Array.isArray(data)
        ? data
        : (Array.isArray(data?.data) ? data.data : (data && typeof data === "object" ? [data] : []));

    if (!rows.length) {
        container.innerHTML = `<p style="color:#64748b;margin:8px 0;">No records found.</p>`;
        return;
    }

    const cols = columns || Array.from(
        rows.reduce((set, row) => {
            if (row && typeof row === "object") {
                Object.keys(row).forEach((k) => set.add(k));
            }
            return set;
        }, new Set())
    );

    const escapeHtml = (v) => String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const thead = `
        <thead>
            <tr>
                <th>SR.NO.</th>
                ${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}
            </tr>
        </thead>
    `;

    const tbody = `
        <tbody>
            ${rows.map((row, i) => {
                const tds = cols.map((c) => {
                    const val = row?.[c];
                    const displayVal = (val !== null && typeof val === "object")
                        ? JSON.stringify(val)
                        : val;
                    return `<td>${escapeHtml(displayVal)}</td>`;
                }).join("");
                return `<tr><td>${i + 1}</td>${tds}</tr>`;
            }).join("")}
        </tbody>
    `;

    container.innerHTML = `
        <div style="overflow:auto;">
            <table class="cmart-report-table">${thead}${tbody}</table>
        </div>
    `;
}

window.renderReportTable = renderReportTable;