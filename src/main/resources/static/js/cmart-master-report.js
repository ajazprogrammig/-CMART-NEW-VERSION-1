window.CmartMasterReportModule = (() => {
    const MASTER_SPECS = {
        Barcode2: {
            title: "QR Code Report",
            api: "/api/products",
            idKey: "productId",
            cols: ["productId", "qrCode", "productName", "supplierName", "invoiceNo", "mrp", "saleAmount", "stockQty"],
            headers: ["ID", "QR Code", "Name", "Supplier", "Invoice", "MRP", "Sale", "Stock"],
            editable: ["productName", "mrp", "saleAmount", "stockQty"]
        },
        Supplier2: {
            title: "Supplier Report",
            api: "/api/suppliers",
            idKey: "supplierId",
            cols: ["supplierId", "supplierCode", "supplierName", "mobile", "city", "state", "pincode"],
            headers: ["ID", "Code", "Name", "Mobile", "City", "State", "Pincode"],
            editable: ["supplierName", "mobile", "city", "state", "pincode"]
        },
        Location2: {
            title: "Location Report",
            api: "/api/locations",
            idKey: "locationId",
            cols: ["locationId", "country", "state", "stateCode", "district", "districtCode", "city", "pincode", "localArea"],
            headers: ["ID", "Country", "State", "State Code", "District", "Dist Code", "City", "Pincode", "Local Area"],
            editable: ["country", "state", "district", "city", "pincode", "localArea"]
        },
        Category2: {
            title: "Category Report",
            api: "/api/categories",
            idKey: "categoryId",
            cols: ["categoryId", "categoryCode", "categoryName"],
            headers: ["ID", "Code", "Category Name"],
            editable: ["categoryName"]
        },
        Brand2: {
            title: "Brand Report",
            api: "/api/brands",
            idKey: "brandId",
            cols: ["brandId", "brandCode", "brandName"],
            headers: ["ID", "Code", "Brand Name"],
            editable: ["brandName"]
        },
        Username2: {
            title: "Username Report",
            api: "/api/users",
            idKey: "userid",
            cols: ["userid", "username", "emailId", "isActive"],
            headers: ["ID", "Username", "Email ID", "Active"],
            editable: ["username", "emailId", "isActive"]
        }
    };

    function hasPage(key) {
        return Boolean(MASTER_SPECS[key]);
    }

    function mount(viewPort, key) {
        const spec = MASTER_SPECS[key];
        if (!spec) return;

        const css = `
.mr-card { background:#ffffff; border-radius:12px; padding:24px; box-shadow:0 4px 18px rgba(0,0,0,0.06); overflow-x:auto; }
.mr-card h2 { font-size:22px; margin-bottom:16px; color:#111827; }
.mr-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:14px; margin-bottom:16px; }
.mr-field { display:flex; flex-direction:column; gap:6px; }
.mr-field label { font-size:13px; font-weight:600; color:#374151; }
.mr-field input { padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:14px; background:#ffffff; color:#111827; }
.mr-btn { background:#2563eb; color:#ffffff; border:none; padding:10px 18px; border-radius:8px; font-size:14px; font-weight:600; cursor:pointer; }
.mr-upd { background:#d97706; color:#ffffff; border:none; padding:5px 10px; border-radius:5px; font-size:12px; cursor:pointer; margin-right:4px; }
.mr-del { background:#dc2626; color:#ffffff; border:none; padding:5px 10px; border-radius:5px; font-size:12px; cursor:pointer; }
.mr-tbl { width:100%; border-collapse:collapse; font-size:13px; margin-top:10px; }
.mr-tbl th, .mr-tbl td { padding:9px 11px; border-bottom:1px solid #e5e7eb; text-align:left; }
.mr-tbl th { background:#f9fafb; font-weight:700; }
.mr-ed { margin-top:16px; padding-top:14px; border-top:2px solid #2563eb; }
.mr-msg { margin-top:14px; padding:10px 14px; border-radius:8px; font-size:13px; background:#ecfdf5; color:#065f46; display:none; word-break:break-word; }
.mr-msg.err { background:#fee2e2; color:#991b1b; }
`;

        const th = spec.headers.map((h) => `<th>${h}</th>`).join("") + "<th>Action</th>";
        const tds = spec.cols.map((c) => `<td>\${esc(r.${c})}</td>`).join("");
        const edIn = spec.editable.map((f) => `<div class="mr-field"><label for="me_${f}">${f}</label><input id="me_${f}" type="text"></div>`).join("");
        const fill = spec.editable.map((f) => `document.getElementById("me_${f}").value = item.${f} ?? "";`).join("\n");
        const read = spec.editable.map((f) => `${f}: document.getElementById("me_${f}").value.trim()`).join(", ");

        const html = `
<div class="mr-card">
    <h2>${spec.title}</h2>
    <table class="mr-tbl"><thead><tr>${th}</tr></thead><tbody id="mrTb"></tbody></table>
    <div id="mrEdBox" class="mr-ed" style="display:none;">
        <h3>Update</h3>
        <form id="mrEdFrm">
            <div class="mr-grid">${edIn}</div>
            <button type="submit" class="mr-btn">Update</button>
        </form>
    </div>
    <div id="mrMsg" class="mr-msg"></div>
</div>`;

        const js = `
(async () => {
    const tb = document.getElementById("mrTb");
    const m = document.getElementById("mrMsg");
    const eb = document.getElementById("mrEdBox");
    const ef = document.getElementById("mrEdFrm");
    if (!tb) return;
    let rows = [], eid = null;
    const esc = window.CmartApi.escapeHtml;

    async function load() {
        try {
            const r = await fetch("${spec.api}", { credentials: "same-origin" });
            if (!r.ok) {
                m.style.display = "block";
                m.className = "mr-msg err";
                m.textContent = "Endpoint not available (" + r.status + ")";
                return;
            }
            rows = await r.json();
            tb.innerHTML = "";
            if (!Array.isArray(rows) || rows.length === 0) {
                tb.innerHTML = '<tr><td colspan="${spec.headers.length + 1}">No records found.</td></tr>';
                return;
            }
            rows.forEach((r, i) => {
                const id = r.${spec.idKey} ?? r.id;
                const tr = document.createElement("tr");
                tr.innerHTML = \`${tds}<td><button type="button" class="mr-upd" data-i="\${i}">Update</button><button type="button" class="mr-del" data-id="\${id}">Delete</button></td>\`;
                tb.appendChild(tr);
            });
        } catch (err) {
            m.style.display = "block";
            m.className = "mr-msg err";
            m.textContent = "Load error: " + err.message;
        }
    }

    tb.addEventListener("click", async (e) => {
        const i = e.target.getAttribute("data-i");
        const d = e.target.getAttribute("data-id");
        if (i !== null && eb) {
            const item = rows[Number(i)];
            eid = item.${spec.idKey} ?? item.id;
            ${fill}
            eb.style.display = "block";
        }
        if (d !== null && confirm("Delete record?")) {
            const r = await fetch(\`${spec.api}/\${d}\`, { method: "DELETE", credentials: "same-origin" });
            m.style.display = "block";
            m.className = r.ok ? "mr-msg" : "mr-msg err";
            m.textContent = r.ok ? "Deleted." : "Failed.";
            if (r.ok) await load();
        }
    });

    if (ef) {
        ef.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (eid == null) return;
            const r = await window.CmartApi.requestJson(\`${spec.api}/\${eid}\`, {
                method: "PUT",
                body: JSON.stringify({ ${read} })
            });
            m.style.display = "block";
            m.className = r.ok ? "mr-msg" : "mr-msg err";
            m.textContent = r.ok ? "Updated." : "Failed.";
            if (r.ok) {
                eb.style.display = "none";
                eid = null;
                await load();
            }
        });
    }

    await load();
})();`;

        window.CmartApi.applyStyles("cmart-master-report-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { hasPage, mount };
})();