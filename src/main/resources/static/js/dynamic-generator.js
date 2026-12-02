document.addEventListener("DOMContentLoaded", async () => {
    const viewPort = document.getElementById("dynamicViewPort");
    const banner = document.getElementById("wsBanner");
    const logoutBtn = document.getElementById("logoutBtn");
    const downloadBtn = document.getElementById("downloadFilesBtn");

    let currentBundle = null;

    async function verifySession() {
        try {
            const res = await fetch("/api/auth/session", {
                method: "GET",
                credentials: "same-origin"
            });
            if (!res.ok) {
                window.location.href = "/";
                return false;
            }
            return true;
        } catch (e) {
            window.location.href = "/";
            return false;
        }
    }

    const okSession = await verifySession();
    if (!okSession) return;

    function showBanner(text, isError = false) {
        if (!banner) return;
        banner.textContent = text;
        banner.className = isError ? "ws-banner error" : "ws-banner";
        banner.style.display = "block";
    }

    const PAGE_SPECS = {
        Barcode: {
            mode: "add",
            title: "Add QR code",
            api: "/api/products",
            fields: [
                { id: "productName", label: "Product Name *", type: "text", val: "", req: true },
                { id: "mrp", label: "MRP", type: "number", val: "0", req: false },
                { id: "salePrice", label: "Sale Price", type: "number", val: "0", req: false },
                { id: "stockQty", label: "Stock Qty", type: "number", val: "0", req: false }
            ],
            toPayload: "(v) => ({ productName: v.productName, mrp: Number(v.mrp||0), salePrice: Number(v.salePrice||0), stockQty: Number(v.stockQty||0) })"
        },
        Supplier: {
            mode: "add",
            title: "Add Supplier",
            api: "/api/suppliers",
            fields: [
                { id: "supplierName", label: "Supplier Name *", type: "text", val: "", req: true },
                { id: "contactPerson", label: "Contact Person", type: "text", val: "", req: false },
                { id: "mobile", label: "Mobile", type: "text", val: "", req: false },
                { id: "email", label: "Email", type: "email", val: "", req: false },
                { id: "city", label: "City", type: "text", val: "", req: false },
                { id: "state", label: "State", type: "text", val: "", req: false },
                { id: "pincode", label: "Pincode", type: "text", val: "", req: false },
                { id: "gstin", label: "GSTIN", type: "text", val: "", req: false }
            ],
            toPayload: "(v) => ({ supplierName: v.supplierName, contactPerson: v.contactPerson||null, mobile: v.mobile||null, email: v.email||null, city: v.city||null, state: v.state||null, pincode: v.pincode||null, gstin: v.gstin||null })"
        },
        Location: {
            mode: "add",
            title: "Add Location",
            api: "/api/locations",
            fields: [
                { id: "country", label: "Country *", type: "text", val: "India", req: true },
                { id: "state", label: "State", type: "text", val: "", req: false },
                { id: "district", label: "District", type: "text", val: "", req: false },
                { id: "city", label: "City", type: "text", val: "", req: false },
                { id: "pincode", label: "Pincode", type: "text", val: "", req: false },
                { id: "localArea", label: "Local Area", type: "text", val: "", req: false }
            ],
            toPayload: "(v) => ({ country: v.country||'India', state: v.state||null, district: v.district||null, city: v.city||null, pincode: v.pincode||null, localArea: v.localArea||null })"
        },
        Category: {
            mode: "add",
            title: "Add Category",
            api: "/api/categories",
            fields: [
                { id: "categoryName", label: "Category Name *", type: "text", val: "", req: true }
            ],
            toPayload: "(v) => ({ categoryName: v.categoryName })"
        },
        Brand: {
            mode: "add",
            title: "Add Brand",
            api: "/api/brands",
            fields: [
                { id: "brandName", label: "Brand Name *", type: "text", val: "", req: true }
            ],
            toPayload: "(v) => ({ brandName: v.brandName })"
        },
        Username: {
            mode: "add",
            title: "Add Username",
            api: "/api/users",
            fields: [
                { id: "username", label: "Username *", type: "text", val: "", req: true },
                { id: "role", label: "Role", type: "text", val: "USER", req: false }
            ],
            toPayload: "(v) => ({ username: v.username, role: v.role||'USER' })"
        },
        Barcode2: {
            mode: "report",
            title: "QR code Report",
            api: "/api/products",
            idKey: "productId",
            cols: ["productId", "productName", "mrp", "salePrice", "stockQty"],
            headers: ["ID", "Name", "MRP", "Sale", "Stock"],
            editable: ["productName", "mrp", "salePrice", "stockQty"]
        },
        Supplier2: {
            mode: "report",
            title: "Supplier Report",
            api: "/api/suppliers",
            idKey: "supplierId",
            cols: ["supplierId", "supplierCode", "supplierName", "mobile", "city", "state", "pincode"],
            headers: ["ID", "Code", "Name", "Mobile", "City", "State", "Pincode"],
            editable: ["supplierName", "mobile", "city", "state", "pincode"]
        },
        Location2: {
            mode: "report",
            title: "Location Report",
            api: "/api/locations",
            idKey: "locationId",
            cols: ["locationId", "country", "state", "stateCode", "district", "districtCode", "city", "pincode"],
            headers: ["ID", "Country", "State", "State Code", "District", "Dist Code", "City", "Pincode"],
            editable: ["country", "state", "district", "city", "pincode"]
        },
        Category2: {
            mode: "report",
            title: "Category Report",
            api: "/api/categories",
            idKey: "categoryId",
            cols: ["categoryId", "categoryCode", "categoryName"],
            headers: ["ID", "Code", "Category Name"],
            editable: ["categoryName"]
        },
        Brand2: {
            mode: "report",
            title: "Brand Report",
            api: "/api/brands",
            idKey: "brandId",
            cols: ["brandId", "brandCode", "brandName"],
            headers: ["ID", "Code", "Brand Name"],
            editable: ["brandName"]
        },
        Username2: {
            mode: "report",
            title: "Username Report",
            api: "/api/users",
            idKey: "id",
            cols: ["id", "username", "role"],
            headers: ["ID", "Username", "Role"],
            editable: ["username", "role"]
        }
    };

    function generateAssets(pageKey) {
        const spec = PAGE_SPECS[pageKey] || PAGE_SPECS.Supplier;

        const cssSource = `/* Auto-generated CSS for ${pageKey}.css */
.dyn-panel-${pageKey} {
    background: #ffffff;
    border-radius: 10px;
    padding: 22px;
    box-shadow: 0 3px 14px rgba(0, 0, 0, 0.06);
    max-width: 980px;
}
.dyn-panel-${pageKey} h2 {
    font-size: 20px;
    margin-bottom: 14px;
    color: #111827;
}
.dyn-grid-${pageKey} {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(205px, 1fr));
    gap: 12px;
    margin-bottom: 12px;
}
.dyn-field-${pageKey} {
    display: flex;
    flex-direction: column;
    gap: 5px;
}
.dyn-field-${pageKey} label {
    font-size: 13px;
    font-weight: 600;
    color: #374151;
}
.dyn-field-${pageKey} input {
    padding: 8px 10px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 14px;
}
.dyn-btn-save-${pageKey} {
    background: #2563eb;
    color: #ffffff;
    border: none;
    padding: 9px 16px;
    border-radius: 6px;
    font-weight: 600;
    cursor: pointer;
}
.dyn-tbl-${pageKey} {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
    margin-top: 10px;
}
.dyn-tbl-${pageKey} th, .dyn-tbl-${pageKey} td {
    padding: 8px 10px;
    border-bottom: 1px solid #e5e7eb;
    text-align: left;
}
.dyn-tbl-${pageKey} th {
    background: #f9fafb;
    font-weight: 700;
}
.dyn-btn-upd-${pageKey} {
    background: #d97706;
    color: #ffffff;
    border: none;
    padding: 5px 10px;
    border-radius: 5px;
    font-size: 12px;
    cursor: pointer;
    margin-right: 4px;
}
.dyn-btn-del-${pageKey} {
    background: #dc2626;
    color: #ffffff;
    border: none;
    padding: 5px 10px;
    border-radius: 5px;
    font-size: 12px;
    cursor: pointer;
}
.dyn-edit-box-${pageKey} {
    margin-top: 16px;
    padding-top: 14px;
    border-top: 2px solid #2563eb;
}
.dyn-msg-${pageKey} {
    margin-top: 12px;
    padding: 9px 12px;
    border-radius: 6px;
    font-size: 13px;
    background: #ecfdf5;
    color: #065f46;
}
`;

        if (spec.mode === "add") {
            const inputsHtml = spec.fields.map((f) =>
                `<div class="dyn-field-${pageKey}"><label for="f_${pageKey}_${f.id}">${f.label}</label><input id="f_${pageKey}_${f.id}" type="${f.type}" value="${f.val}" ${f.req ? "required" : ""}></div>`
            ).join("\n                    ");

            const collectLines = spec.fields.map((f) =>
                `v.${f.id} = document.getElementById("f_${pageKey}_${f.id}").value.trim();`
            ).join("\n            ");

            const jsSource = `// Auto-generated JS for ${pageKey}.js
(() => {
    const form = document.getElementById("form_${pageKey}");
    const msg = document.getElementById("msg_${pageKey}");
    if (!form) return;
    const payloadFn = ${spec.toPayload};
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const v = {};
        ${collectLines}
        const res = await fetch("${spec.api}", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payloadFn(v))
        });
        msg.style.display = "block";
        if (!res.ok) {
            msg.textContent = "Save failed (" + res.status + "): " + (await res.text());
            return;
        }
        const saved = await res.json();
        const code = saved.supplierCode || saved.categoryCode || saved.brandCode || saved.stateCode || saved.districtCode || "";
        msg.textContent = "Saved successfully" + (code ? " [" + code + "]" : ".");
        form.reset();
    });
})();
`;

            const htmlSource = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>${spec.title}</title>
    <link rel="stylesheet" href="/css/${pageKey}.css">
</head>
<body>
    <div class="dyn-panel-${pageKey}">
        <h2>${spec.title}</h2>
        <form id="form_${pageKey}">
            <div class="dyn-grid-${pageKey}">
                ${inputsHtml}
            </div>
            <button type="submit" class="dyn-btn-save-${pageKey}">Save</button>
        </form>
        <div id="msg_${pageKey}" class="dyn-msg-${pageKey}" style="display:none;"></div>
    </div>
    <script src="/js/${pageKey}.js"></script>
</body>
</html>
`;
            return { pageKey, htmlSource, cssSource, jsSource };
        }

        // Report mode (View / Update / Delete)
        const thHtml = spec.headers.map((h) => `<th>${h}</th>`).join("") + "<th>Actions</th>";
        const tdExpr = spec.cols.map((c) => `<td>\${esc(r.${c})}</td>`).join("");
        const editInputs = spec.editable.map((f) =>
            `<div class="dyn-field-${pageKey}"><label for="ed_${pageKey}_${f}">${f}</label><input id="ed_${pageKey}_${f}" type="text"></div>`
        ).join("\n                    ");
        const setEditVals = spec.editable.map((f) =>
            `document.getElementById("ed_${pageKey}_${f}").value = item.${f} ?? "";`
        ).join("\n            ");
        const buildEditPayload = spec.editable.map((f) =>
            `${f}: document.getElementById("ed_${pageKey}_${f}").value.trim()`
        ).join(", ");

        const jsSource = `// Auto-generated JS for ${pageKey}.js
(async () => {
    const tbody = document.getElementById("tbody_${pageKey}");
    const msg = document.getElementById("msg_${pageKey}");
    const editBox = document.getElementById("editBox_${pageKey}");
    const editForm = document.getElementById("editForm_${pageKey}");
    if (!tbody) return;

    let rows = [];
    let editId = null;
    const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    async function loadTable() {
        const res = await fetch("${spec.api}", { credentials: "same-origin" });
        if (!res.ok) return;
        rows = await res.json();
        tbody.innerHTML = "";
        (Array.isArray(rows) ? rows : []).forEach((r, idx) => {
            const id = r.${spec.idKey} ?? r.id;
            const tr = document.createElement("tr");
            tr.innerHTML = \`${tdExpr}<td><button type="button" class="dyn-btn-upd-${pageKey}" data-idx="\${idx}">Update</button><button type="button" class="dyn-btn-del-${pageKey}" data-id="\${id}">Delete</button></td>\`;
            tbody.appendChild(tr);
        });
    }

    tbody.addEventListener("click", async (e) => {
        const idx = e.target.getAttribute("data-idx");
        const delId = e.target.getAttribute("data-id");
        if (idx !== null) {
            const item = rows[Number(idx)];
            editId = item.${spec.idKey} ?? item.id;
            ${setEditVals}
            editBox.style.display = "block";
        }
        if (delId !== null && confirm("Delete this record?")) {
            const res = await fetch(\`${spec.api}/\${delId}\`, { method: "DELETE", credentials: "same-origin" });
            msg.style.display = "block";
            msg.textContent = res.ok ? "Deleted." : "Delete failed (" + res.status + ")";
            if (res.ok) await loadTable();
        }
    });

    editForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (editId == null) return;
        const payload = { ${buildEditPayload} };
        const res = await fetch(\`${spec.api}/\${editId}\`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        msg.style.display = "block";
        msg.textContent = res.ok ? "Updated." : "Update failed (" + res.status + ")";
        if (res.ok) {
            editBox.style.display = "none";
            editId = null;
            await loadTable();
        }
    });

    await loadTable();
})();
`;

        const htmlSource = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>${spec.title}</title>
    <link rel="stylesheet" href="/css/${pageKey}.css">
</head>
<body>
    <div class="dyn-panel-${pageKey}">
        <h2>${spec.title}</h2>
        <table class="dyn-tbl-${pageKey}">
            <thead><tr>${thHtml}</tr></thead>
            <tbody id="tbody_${pageKey}"></tbody>
        </table>
        <div id="editBox_${pageKey}" class="dyn-edit-box-${pageKey}" style="display:none;">
            <h3>Update Record</h3>
            <form id="editForm_${pageKey}">
                <div class="dyn-grid-${pageKey}">
                    ${editInputs}
                </div>
                <button type="submit" class="dyn-btn-save-${pageKey}">Update</button>
            </form>
        </div>
        <div id="msg_${pageKey}" class="dyn-msg-${pageKey}" style="display:none;"></div>
    </div>
    <script src="/js/${pageKey}.js"></script>
</body>
</html>
`;

        return { pageKey, htmlSource, cssSource, jsSource };
    }

    function renderDynamicPage(pageKey) {
        document.querySelectorAll(".ws-link").forEach((a) => {
            a.classList.toggle("active", a.dataset.page === pageKey);
        });

        const bundle = generateAssets(pageKey);
        currentBundle = bundle;

        let styleEl = document.getElementById("dyn-live-style");
        if (!styleEl) {
            styleEl = document.createElement("style");
            styleEl.id = "dyn-live-style";
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = bundle.cssSource;

        const bodyMatch = bundle.htmlSource.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        viewPort.innerHTML = bodyMatch ? bodyMatch[1] : bundle.htmlSource;

        const oldScript = document.getElementById("dyn-live-script");
        if (oldScript) oldScript.remove();

        const scriptEl = document.createElement("script");
        scriptEl.id = "dyn-live-script";
        scriptEl.textContent = bundle.jsSource;
        document.body.appendChild(scriptEl);

        showBanner(`Generated & loaded: ${pageKey}.html, ${pageKey}.css, ${pageKey}.js`);
    }

    function saveFile(filename, text, mime) {
        const blob = new Blob([text], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    if (downloadBtn) {
        downloadBtn.addEventListener("click", () => {
            if (!currentBundle) {
                showBanner("Pehle left menu ke kisi link par click karein.", true);
                return;
            }
            const { pageKey, htmlSource, cssSource, jsSource } = currentBundle;
            saveFile(`${pageKey}.html`, htmlSource, "text/html;charset=utf-8");
            saveFile(`${pageKey}.css`, cssSource, "text/css;charset=utf-8");
            saveFile(`${pageKey}.js`, jsSource, "application/javascript;charset=utf-8");
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
            window.location.href = "/";
        });
    }

    document.addEventListener("click", (e) => {
        const link = e.target.closest(".ws-link[data-page]");
        if (!link) return;
        e.preventDefault();
        renderDynamicPage(link.dataset.page);
    });

    // Initial page on load (from URL hash or default Supplier)
    const hashKey = (window.location.hash || "").replace(/^#/, "");
    renderDynamicPage(PAGE_SPECS[hashKey] ? hashKey : "Supplier");
});