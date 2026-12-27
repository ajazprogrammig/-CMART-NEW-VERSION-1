(() => {
    const batchEl = document.getElementById("repBatchId");
    const productEl = document.getElementById("repProductName");
    const createdByEl = document.getElementById("repCreatedBy");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tableEl = document.getElementById("qrReportTable");
    const tbody = document.getElementById("qrReportTableBody");
    const pagerEl = document.getElementById("qrReportPager");

    const modal = document.getElementById("batchProductsModal");
    const modalTitle = document.getElementById("batchModalTitle");
    const modalBody = document.getElementById("batchProductsBody");
    const closeModalBtn = document.getElementById("closeBatchModalBtn");
    const printQrImagesBtn = document.getElementById("printQrImagesBtn");
    const printDetailsHtmlBtn = document.getElementById("printDetailsHtmlBtn");

    const singleQrModal = document.getElementById("singleQrModal");
    const singleQrTitle = document.getElementById("singleQrTitle");
    const singleQrImg = document.getElementById("singleQrImg");
    const singleQrMeta = document.getElementById("singleQrMeta");
    const printSingleQrBtn = document.getElementById("printSingleQrBtn");
    const closeSingleQrBtn = document.getElementById("closeSingleQrBtn");

    let activeBatchId = "";
    let activeProducts = [];
    let activeSingleQr = null;
    let qrTableCtrl = null;

    const pick = (r, ...keys) => {
        for (const k of keys) {
            if (r && Object.prototype.hasOwnProperty.call(r, k) && r[k] !== undefined && r[k] !== null && r[k] !== "") {
                return r[k];
            }
        }
        return "";
    };

    const escapeHtml = (v) => String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    function normalizeBatchRow(r) {
        const activeVal = pick(r, "isActive", "is_active");
        return {
            batchId: String(pick(r, "batchId", "batch_id")),
            productName: String(pick(r, "productName", "product_name")),
            categoryName: String(pick(r, "categoryName", "category_name")),
            brandName: String(pick(r, "brandName", "brand_name")),
            supplierName: String(pick(r, "supplierName", "supplier_name")),
            invoiceNo: String(pick(r, "invoiceNo", "invoice_no")),
            quantityReceived: Number(pick(r, "quantityReceived", "numberOfProduct", "number_of_product") || 0),
            purchasePrice: Number(pick(r, "purchasePrice", "purchaseAmount", "purchase_amount") || 0),
            profitPercentage: Number(pick(r, "profitPercentage", "profitPercent", "profit_percent") || 0),
            mrp: Number(pick(r, "mrp") || 0),
            discountPercentage: Number(pick(r, "discountPercentage", "discountPercent", "discount_percent") || 0),
            saleAmount: Number(pick(r, "saleAmount", "sellingPrice", "sale_amount", "selling_price") || 0),
            discountPercentOnBatch: Number(pick(r, "discountPercentOnBatch", "discount_percent_on_batch") || 0),
            batchAmount: Number(pick(r, "batchAmount", "batch_amount") || 0),
            purchaseDate: String(pick(r, "purchaseDate", "purchase_datetime", "purchase_date")),
            manufacturingDate: String(pick(r, "manufacturingDate", "manufacturing_datetime", "manufacturing_date")),
            expiryDate: String(pick(r, "expiryDate", "expiry_datetime", "expiry_date")),
            status: String(pick(r, "status") || (Number(activeVal) === 0 ? "Inactive" : "Active")),
            createdBy: String(pick(r, "createdBy", "created_by")),
            createdAt: String(pick(r, "createdAt", "createdDatetime", "created_at", "created_datetime")),
            updatedBy: String(pick(r, "updatedBy", "updatedByName", "updated_by", "updateBy")),
            updatedAt: String(pick(r, "updatedAt", "updatedDatetime", "updated_at", "updated_datetime"))
        };
    }

    function renderBatchRow(r, i) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="num-col">${i + 1}</td>
            <td><a href="javascript:void(0)" class="qr-batch-link" data-batch="${escapeHtml(r.batchId)}">${escapeHtml(r.batchId)}</a></td>
            <td>${escapeHtml(r.productName)}</td>
            <td>${escapeHtml(r.categoryName)}</td>
            <td>${escapeHtml(r.brandName)}</td>
            <td>${escapeHtml(r.supplierName)}</td>
            <td>${escapeHtml(r.invoiceNo)}</td>
            <td>${escapeHtml(r.quantityReceived)}</td>
            <td>${escapeHtml(r.purchasePrice)}</td>
            <td>${escapeHtml(r.profitPercentage)}</td>
            <td>${escapeHtml(r.mrp)}</td>
            <td>${escapeHtml(r.discountPercentage)}</td>
            <td>${escapeHtml(r.saleAmount)}</td>
            <td>${escapeHtml(r.discountPercentOnBatch)}</td>
            <td>${escapeHtml(r.batchAmount)}</td>
            <td>${escapeHtml(r.purchaseDate)}</td>
            <td>${escapeHtml(r.manufacturingDate)}</td>
            <td>${escapeHtml(r.expiryDate)}</td>
            <td>${escapeHtml(r.status)}</td>
            <td>${escapeHtml(r.createdBy)}</td>
            <td>${escapeHtml(r.createdAt)}</td>
            <td>${escapeHtml(r.updatedBy)}</td>
            <td>${escapeHtml(r.updatedAt)}</td>
        `;
        return tr;
    }

    function renderRows(rows) {
        if (!tableEl || !tbody) return;
        const normalized = Array.isArray(rows) ? rows.map(normalizeBatchRow) : [];

        if (typeof attachTableSortAndPagination === "function") {
            if (!qrTableCtrl) {
                qrTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "createdAt",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="23">No QR records found.</td></tr>`,
                    renderRow: renderBatchRow
                });
            } else {
                qrTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="23">No QR records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, i) => renderBatchRow(r, i).outerHTML).join("");
    }

    async function loadReport() {
        try {
            const qs = new URLSearchParams();
            if (batchEl?.value.trim()) qs.set("batchId", batchEl.value.trim());
            if (productEl?.value.trim()) qs.set("productName", productEl.value.trim());
            if (createdByEl?.value.trim()) qs.set("createdBy", createdByEl.value.trim());
            if (fromEl?.value) qs.set("fromDate", fromEl.value);
            if (toEl?.value) qs.set("toDate", toEl.value);

            const url = qs.toString() ? `/api/batches/search?${qs.toString()}` : "/api/batches";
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
            console.error("QR report load failed:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="23">Failed to load QR batches.</td></tr>`;
        }
    }

    async function openBatchProductsModal(batchId) {
        if (!batchId) return;
        activeBatchId = batchId;
        activeProducts = [];
        if (modalTitle) modalTitle.textContent = `Batch Products — ${batchId}`;
        if (modalBody) modalBody.innerHTML = `<tr><td colspan="23">Loading...</td></tr>`;
        if (modal) modal.style.display = "flex";

        try {
            const res = await fetch(`/api/batches/${encodeURIComponent(batchId)}/products`, {
                credentials: "same-origin"
            });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json().catch(() => []) : [];
            activeProducts = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderModalProducts(activeProducts);
        } catch (err) {
            console.error("Failed to load batch products:", err);
            if (modalBody) modalBody.innerHTML = `<tr><td colspan="23">Failed to load products.</td></tr>`;
        }
    }

    function renderModalProducts(rows) {
        if (!modalBody) return;
        if (!rows.length) {
            modalBody.innerHTML = `<tr><td colspan="23">No products found for this batch.</td></tr>`;
            return;
        }
        modalBody.innerHTML = rows.map((p, idx) => {
            const imgSrc = pick(p, "qrImageBase64", "qr_image_base64");
            const qrCode = pick(p, "qrCode", "qr_code");
            const imgHtml = imgSrc
                ? `<img src="${imgSrc}" alt="${escapeHtml(qrCode)}" class="qr-thumb" data-idx="${idx}" title="Click to preview & print">`
                : "-";
            const activeVal = pick(p, "isActive", "is_active");
            const statusText = pick(p, "status") || (Number(activeVal) === 0 ? "Inactive" : "Active");
            const updatedByText = pick(p, "updatedByName", "updated_by_name", "updatedBy", "updated_by", "updateBy", "update_by");
            const updatedAtText = pick(p, "updatedAt", "updated_at", "updatedDatetime", "updated_datetime");

            return `
                <tr>
                    <td>${idx + 1}</td>
                    <td>${imgHtml}</td>
                    <td>${escapeHtml(qrCode)}</td>
                    <td>${escapeHtml(pick(p, "productName", "product_name"))}</td>
                    <td>${escapeHtml(pick(p, "categoryName", "category_name"))}</td>
                    <td>${escapeHtml(pick(p, "brandName", "brand_name"))}</td>
                    <td>${escapeHtml(pick(p, "supplierName", "supplier_name"))}</td>
                    <td>${escapeHtml(pick(p, "invoiceNo", "invoice_no"))}</td>
                    <td>${escapeHtml(pick(p, "purchaseAmount", "purchase_amount") || 0)}</td>
                    <td>${escapeHtml(pick(p, "profitPercent", "profit_percent") || 0)}</td>
                    <td>${escapeHtml(pick(p, "mrp") || 0)}</td>
                    <td>${escapeHtml(pick(p, "discountPercent", "discount_percent") || 0)}</td>
                    <td>${escapeHtml(pick(p, "saleAmount", "sale_amount") || 0)}</td>
                    <td>${escapeHtml(pick(p, "discountPercentOnBatch", "discount_percent_on_batch") || 0)}</td>
                    <td>${escapeHtml(pick(p, "batchAmount", "batch_amount") || 0)}</td>
                    <td>${escapeHtml(pick(p, "purchaseDate", "purchase_date"))}</td>
                    <td>${escapeHtml(pick(p, "manufacturingDate", "manufacturing_date"))}</td>
                    <td>${escapeHtml(pick(p, "expiryDate", "expiry_date"))}</td>
                    <td>${escapeHtml(statusText)}</td>
                    <td>${escapeHtml(pick(p, "createdByName", "created_by_name", "createdBy", "created_by"))}</td>
                    <td>${escapeHtml(pick(p, "createdDatetime", "created_datetime", "createdAt", "created_at"))}</td>
                    <td>${escapeHtml(updatedByText)}</td>
                    <td>${escapeHtml(updatedAtText)}</td>
                </tr>`;
        }).join("");
    }

    function openSingleQrModal(product) {
        if (!product) return;
        activeSingleQr = product;

        const imgSrc = pick(product, "qrImageBase64", "qr_image_base64");
        const qrCode = pick(product, "qrCode", "qr_code");
        const productName = pick(product, "productName", "product_name");
        const batchId = pick(product, "batchId", "batch_id") || activeBatchId;
        const mrp = pick(product, "mrp") || 0;
        const saleAmount = pick(product, "saleAmount", "sale_amount") || 0;

        if (singleQrTitle) singleQrTitle.textContent = `QR Preview — ${qrCode}`;
        if (singleQrImg) {
            singleQrImg.src = imgSrc || "";
            singleQrImg.style.display = imgSrc ? "block" : "none";
        }
        if (singleQrMeta) {
            singleQrMeta.innerHTML = `
                <div><strong>Product:</strong> ${escapeHtml(productName)}</div>
                <div><strong>Batch:</strong> ${escapeHtml(batchId)}</div>
                <div><strong>QR Code:</strong> ${escapeHtml(qrCode)}</div>
                <div><strong>MRP:</strong> ₹${escapeHtml(mrp)} | <strong>Sale:</strong> ₹${escapeHtml(saleAmount)}</div>
            `;
        }
        if (singleQrModal) singleQrModal.style.display = "flex";
    }

    function printSingleQr() {
        if (!activeSingleQr) return;
        const imgSrc = pick(activeSingleQr, "qrImageBase64", "qr_image_base64");
        const qrCode = pick(activeSingleQr, "qrCode", "qr_code");
        const productName = pick(activeSingleQr, "productName", "product_name");
        const batchId = pick(activeSingleQr, "batchId", "batch_id") || activeBatchId;
        const mrp = pick(activeSingleQr, "mrp") || 0;
        const saleAmount = pick(activeSingleQr, "saleAmount", "sale_amount") || 0;

        const win = window.open("", "_blank", "width=460,height=580");
        if (!win) return;
        win.document.write(`
            <html><head><title>Print QR - ${escapeHtml(qrCode)}</title>
            <style>
                body{font-family:Arial,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;}
                .card{border:1px solid #cbd5e1;padding:18px;text-align:center;width:270px;border-radius:8px;}
                img{width:210px;height:210px;object-fit:contain;}
                .name{font-size:14px;font-weight:700;margin-top:8px;}
                .meta{font-size:12px;color:#334155;margin-top:4px;line-height:1.5;}
            </style></head><body>
                <div class="card">
                    ${imgSrc ? `<img src="${imgSrc}" alt="${escapeHtml(qrCode)}">` : "<div>No Image</div>"}
                    <div class="name">${escapeHtml(productName)}</div>
                    <div class="meta">Batch: ${escapeHtml(batchId)}<br>QR: ${escapeHtml(qrCode)}<br>MRP: ₹${escapeHtml(mrp)} | Sale: ₹${escapeHtml(saleAmount)}</div>
                </div>
                <script>window.onload=()=>window.print();<\/script>
            </body></html>
        `);
        win.document.close();
    }

    function printQrImagesOnly() {
        if (!activeProducts.length) return;
        const win = window.open("", "_blank", "width=900,height=700");
        if (!win) return;
        const cards = activeProducts.map((p) => {
            const imgSrc = pick(p, "qrImageBase64", "qr_image_base64");
            const qrCode = pick(p, "qrCode", "qr_code");
            const productName = pick(p, "productName", "product_name");
            const mrp = pick(p, "mrp") || 0;
            const saleAmount = pick(p, "saleAmount", "sale_amount") || 0;
            return `
                <div style="border:1px solid #cbd5e1;padding:10px;text-align:center;width:185px;break-inside:avoid;">
                    ${imgSrc ? `<img src="${imgSrc}" style="width:140px;height:140px;object-fit:contain;">` : "<div>No Image</div>"}
                    <div style="font-size:12px;font-weight:700;margin-top:6px;">${escapeHtml(productName)}</div>
                    <div style="font-size:11px;color:#334155;">QR: ${escapeHtml(qrCode)}</div>
                    <div style="font-size:11px;">MRP: ₹${escapeHtml(mrp)} | Sale: ₹${escapeHtml(saleAmount)}</div>
                </div>`;
        }).join("");
        win.document.write(`
            <html><head><title>QR Images - ${escapeHtml(activeBatchId)}</title>
            <style>body{font-family:Arial,sans-serif;padding:16px;}.grid{display:flex;flex-wrap:wrap;gap:12px;}</style>
            </head><body><h3>Batch: ${escapeHtml(activeBatchId)}</h3><div class="grid">${cards}</div>
            <script>window.onload=()=>window.print();<\/script></body></html>
        `);
        win.document.close();
    }

    function printProductHtmlTable() {
        const tableEl = document.getElementById("batchProductsTable");
        if (!tableEl) return;
        const win = window.open("", "_blank", "width=1100,height=750");
        if (!win) return;
        win.document.write(`
            <html><head><title>Batch Products - ${escapeHtml(activeBatchId)}</title>
            <style>
                body{font-family:Arial,sans-serif;padding:16px;}
                table{width:100%;border-collapse:collapse;font-size:11px;}
                th,td{border:1px solid #cbd5e1;padding:5px 6px;text-align:left;}
                th{background:#0f172a;color:#fff;}
                img{width:46px;height:46px;object-fit:contain;}
            </style>
            </head><body><h3>Batch Products — ${escapeHtml(activeBatchId)}</h3>${tableEl.outerHTML}
            <script>window.onload=()=>window.print();<\/script></body></html>
        `);
        win.document.close();
    }

    tbody?.addEventListener("click", (e) => {
        const link = e.target.closest(".qr-batch-link");
        if (!link) return;
        openBatchProductsModal(link.dataset.batch || "");
    });

    modalBody?.addEventListener("click", (e) => {
        const thumb = e.target.closest(".qr-thumb");
        if (!thumb) return;
        const idx = Number(thumb.dataset.idx);
        if (!Number.isNaN(idx) && activeProducts[idx]) {
            openSingleQrModal(activeProducts[idx]);
        }
    });

    printSingleQrBtn?.addEventListener("click", printSingleQr);
    closeSingleQrBtn?.addEventListener("click", () => {
        if (singleQrModal) singleQrModal.style.display = "none";
    });
    singleQrModal?.addEventListener("click", (e) => {
        if (e.target === singleQrModal) singleQrModal.style.display = "none";
    });

    printQrImagesBtn?.addEventListener("click", printQrImagesOnly);
    printDetailsHtmlBtn?.addEventListener("click", printProductHtmlTable);
    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    modal?.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });

    searchBtn?.addEventListener("click", loadReport);
    resetBtn?.addEventListener("click", () => {
        if (batchEl) batchEl.value = "";
        if (productEl) productEl.value = "";
        if (createdByEl) createdByEl.value = "";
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
