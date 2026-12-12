window.CmartSalesReportModule = (() => {
    const SALES_SPECS = {
        SaleDetails: {
            title: "Sale Details Report",
            api: "/api/sales",
            cols: ["billNumber", "billDate", "productId", "productName", "mrp", "salePrice", "quantity", "lineTotal", "billTotal"],
            headers: ["Bill No", "Bill Date", "Prod ID", "Product Name", "MRP", "Sale Price", "Qty", "Line Total", "Bill Total"]
        },
        ProfitLoss: {
            title: "Profit & Loss Report",
            api: "/api/profit-loss",
            cols: ["billNumber", "billDate", "productName", "quantity", "purchasePrice", "salePrice", "costTotal", "saleTotal", "profitLoss"],
            headers: ["Bill No", "Date", "Product", "Qty", "Purchase", "Sale", "Cost Total", "Sale Total", "Profit / Loss"]
        },
        StockReport: {
            title: "Stock Report",
            api: "/api/stock",
            cols: ["productId", "productName", "mrp", "salePrice", "quantityReceived", "quantityAvailable", "quantityDamaged", "stockValue"],
            headers: ["Prod ID", "Product Name", "MRP", "Sale Price", "Received", "Available", "Damaged", "Stock Value"]
        },
        ProductDetails: {
            title: "Product Details Report",
            api: "/api/inventory-products",
            cols: ["srNo", "batchId", "qrCode", "productName", "categoryName", "brandName", "supplierName", "invoiceNo", "mrp", "saleAmount"],
            headers: ["SR.NO.", "Batch ID", "QR Code", "Product Name", "Category", "Brand", "Supplier", "Invoice", "MRP", "Sale"]
        },
        BatchDetails: {
            title: "Batch Details Report",
            api: "/api/batches",
            cols: ["batchId", "productName", "supplierName", "invoiceNo", "purchaseDate", "manufacturingDate", "expiryDate", "purchasePrice", "sellingPrice", "quantityReceived", "quantityAvailable", "batchStatus"],
            headers: ["Batch ID", "Product", "Supplier", "Invoice", "Purchase Date", "Mfg Date", "Expiry Date", "Purch Price", "Sell Price", "Received", "Available", "Status"]
        }
    };

    function hasPage(key) {
        return Boolean(SALES_SPECS[key]);
    }

    function mount(viewPort, key) {
        const spec = SALES_SPECS[key];
        if (!spec) return;

        const isProductDetails = key === "ProductDetails";
        const isSaleDetails = key === "SaleDetails";

        const css = `
.sr-card { background:#ffffff; border-radius:12px; padding:24px; box-shadow:0 4px 18px rgba(0,0,0,0.06); overflow-x:auto; }
.sr-head { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:16px; }
.sr-card h2 { font-size:22px; margin:0; color:#111827; }
.sr-search-bar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.sr-search-inp { padding:8px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; min-width:220px; color:#111827; }
.sr-search-inp:focus { outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,0.12); }
.sr-btn { background:#2563eb; color:#ffffff; border:none; padding:8px 14px; border-radius:8px; font-size:13px; font-weight:600; cursor:pointer; text-decoration:none; display:inline-block; }
.sr-btn:hover { background:#1d4ed8; }
.sr-btn-clear { background:#64748b; color:#ffffff; border:none; padding:8px 12px; border-radius:8px; font-size:13px; font-weight:600; cursor:pointer; }
.sr-btn-clear:hover { background:#475569; }
.sr-tbl { width:100%; border-collapse:collapse; font-size:13px; margin-top:10px; }
.sr-tbl th, .sr-tbl td { padding:9px 11px; border-bottom:1px solid #e5e7eb; text-align:left; vertical-align:middle; }
.sr-tbl th { background:#f9fafb; font-weight:700; }
.sr-tbl tfoot td { background:#f1f5f9; font-weight:700; color:#111827; border-top:2px solid #cbd5e1; border-bottom:2px solid #cbd5e1; }
.sr-qr-link, .sr-bill-link { color:#2563eb; font-weight:700; text-decoration:underline; cursor:pointer; white-space:nowrap; }
.sr-qr-link:hover, .sr-bill-link:hover { color:#1d4ed8; }
.sr-msg { margin-top:14px; padding:10px 14px; border-radius:8px; font-size:13px; background:#fee2e2; color:#991b1b; display:none; word-break:break-word; }
.sr-modal-backdrop { position:fixed; inset:0; background:rgba(15,23,42,0.55); display:none; align-items:center; justify-content:center; z-index:999; padding:16px; }
.sr-modal-backdrop.open { display:flex; }
.sr-modal-box { background:#ffffff; border-radius:12px; padding:22px 24px; max-width:340px; width:100%; text-align:center; box-shadow:0 16px 36px rgba(15,23,42,0.25); }
.sr-modal-box.bill-box { max-width:460px; max-height:92vh; overflow-y:auto; }
.sr-modal-box h3 { margin:0 0 10px; font-size:17px; color:#111827; }
.sr-modal-box img { width:200px; height:200px; margin:8px auto 12px; display:block; border:1px solid #e5e7eb; border-radius:8px; padding:6px; background:#ffffff; }
.sr-modal-box.bill-box img { width:100%; max-width:400px; height:auto; padding:0; }
.sr-modal-code { font-size:13px; font-weight:700; color:#1f2937; word-break:break-all; margin-bottom:14px; }
.sr-modal-actions { display:flex; gap:8px; justify-content:center; flex-wrap:wrap; }
`;

        const th = spec.headers.map((h) => `<th>${h}</th>`).join("");
        const tds = spec.cols.map((c) => {
            if (isProductDetails && c === "srNo") {
                return `<td>\${idx + 1}</td>`;
            }
            if (isProductDetails && c === "qrCode") {
                return `<td>\${renderQrCell(r)}</td>`;
            }
            if (isSaleDetails && c === "billNumber") {
                return `<td>\${renderBillCell(r)}</td>`;
            }
            return `<td>\${esc(r["${c}"] ?? "")}</td>`;
        }).join("");

        const searchHtml = isProductDetails
            ? `<div class="sr-search-bar">
                    <input id="srQrSearchInput" class="sr-search-inp" type="text" placeholder="Search QR or product (min 4 chars)...">
                    <button type="button" id="srQrSearchBtn" class="sr-btn">Search QR</button>
                    <button type="button" id="srQrClearBtn" class="sr-btn-clear">Clear</button>
                    <button type="button" id="srQrPrint" class="sr-btn">Print</button>
               </div>`
            : "";

        const tfootHtml = isProductDetails
            ? `<tfoot><tr id="srFootRow">
                    <td>Total</td>
                    <td id="srTotBatch">0</td>
                    <td id="srTotQr">0</td>
                    <td id="srTotName">0</td>
                    <td id="srTotCat">0</td>
                    <td id="srTotBrand">0</td>
                    <td id="srTotSupplier">0</td>
                    <td id="srTotInvoice">0</td>
                    <td id="srTotMrp">0.00</td>
                    <td id="srTotSale">0.00</td>
               </tr></tfoot>`
            : "";

        const qrModalHtml = isProductDetails
            ? `<div id="srQrModal" class="sr-modal-backdrop">
                    <div class="sr-modal-box">
                        <h3 id="srModalTitle">QR Code</h3>
                        <img id="srModalImg" src="" alt="QR Code">
                        <div id="srModalCode" class="sr-modal-code"></div>
                        <div class="sr-modal-actions">
                            <button type="button" id="srModalPrintBtn" class="sr-btn">Print</button>
                            <button type="button" id="srModalCloseBtn" class="sr-btn-clear">Close</button>
                        </div>
                    </div>
               </div>`
            : "";

        const billModalHtml = isSaleDetails
            ? `<div id="srBillModal" class="sr-modal-backdrop">
                    <div class="sr-modal-box bill-box">
                        <h3 id="srBillModalTitle">Bill Receipt</h3>
                        <img id="srBillModalImg" src="" alt="Bill Receipt">
                        <div class="sr-modal-actions">
                            <a id="srBillDownloadLink" class="sr-btn" download="bill.png">Download</a>
                            <button type="button" id="srBillPrintBtn" class="sr-btn">Print</button>
                            <button type="button" id="srBillCloseBtn" class="sr-btn-clear">Close</button>
                        </div>
                    </div>
               </div>`
            : "";

        const html = `
<div class="sr-card">
    <div class="sr-head">
        <h2>${spec.title}</h2>
        ${searchHtml}
    </div>
    <table class="sr-tbl"><thead><tr>${th}</tr></thead><tbody id="srTb"></tbody>${tfootHtml}</table>
    <div id="srMsg" class="sr-msg"></div>
</div>
${qrModalHtml}
${billModalHtml}`;

        const js = `
(async () => {
    const tb = document.getElementById("srTb");
    const m = document.getElementById("srMsg");
    const qrInp = document.getElementById("srQrSearchInput");
    const qrBtn = document.getElementById("srQrSearchBtn");
    const clearBtn = document.getElementById("srQrClearBtn");
    const printBtn = document.getElementById("srQrPrint");

    const modalEl = document.getElementById("srQrModal");
    const modalTitle = document.getElementById("srModalTitle");
    const modalImg = document.getElementById("srModalImg");
    const modalCode = document.getElementById("srModalCode");
    const modalPrintBtn = document.getElementById("srModalPrintBtn");
    const modalCloseBtn = document.getElementById("srModalCloseBtn");

    const billModalEl = document.getElementById("srBillModal");
    const billModalTitle = document.getElementById("srBillModalTitle");
    const billModalImg = document.getElementById("srBillModalImg");
    const billDownloadLink = document.getElementById("srBillDownloadLink");
    const billPrintBtn = document.getElementById("srBillPrintBtn");
    const billCloseBtn = document.getElementById("srBillCloseBtn");

    if (!tb) return;
    const esc = window.CmartApi.escapeHtml;
    let allRows = [];

    function generateBillReceiptDataUrl({ billNumber, billDate, cashier, items, totalAmount }) {
        const rows = Array.isArray(items) ? items : [];
        const totalQty = rows.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
        const totalMrp = rows.reduce((sum, it) => sum + Number(it.mrp || it.salePrice || 0) * Number(it.quantity || 0), 0);
        const netAmt = Number(totalAmount ?? rows.reduce((sum, it) => sum + Number(it.lineTotal ?? (Number(it.salePrice || 0) * Number(it.quantity || 0))), 0));
        const savedAmt = Math.max(0, totalMrp - netAmt);

        const width = 420;
        const rowHeight = 42;
        const height = 340 + rows.length * rowHeight;

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = "#111827";

        let y = 32;
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("TAX INVOICE", width / 2, y);

        y += 24;
        ctx.font = "bold 18px sans-serif";
        ctx.fillText("C-MART RETAIL", width / 2, y);

        y += 20;
        ctx.font = "12px sans-serif";
        ctx.fillText("ANPARA MARKET, SONEBHADRA", width / 2, y);

        y += 26;
        ctx.textAlign = "left";
        ctx.font = "bold 13px sans-serif";
        ctx.fillText("Bill No : " + String(billNumber ?? ""), 24, y);
        ctx.textAlign = "right";
        ctx.font = "12px sans-serif";
        ctx.fillText("Date : " + String(billDate || ""), width - 24, y);

        y += 18;
        ctx.textAlign = "left";
        ctx.fillText("Cashier : " + String(cashier || "admin"), 24, y);

        y += 14;
        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(width - 20, y);
        ctx.stroke();

        y += 20;
        ctx.font = "bold 12px sans-serif";
        ctx.fillText("SN. ITEM", 24, y);
        ctx.fillText("QTY", 215, y);
        ctx.fillText("MRP", 255, y);
        ctx.fillText("PRICE", 305, y);
        ctx.textAlign = "right";
        ctx.fillText("AMOUNT", width - 24, y);

        y += 10;
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(width - 20, y);
        ctx.stroke();

        ctx.font = "12px sans-serif";
        rows.forEach((it, idx) => {
            y += 20;
            ctx.textAlign = "left";
            const pName = String(it.productName || "").slice(0, 22);
            ctx.fillText((idx + 1) + ". " + pName, 24, y);

            y += 16;
            const q = Number(it.quantity || 0);
            const mrp = Number(it.mrp || it.salePrice || 0);
            const pr = Number(it.salePrice || 0);
            const amt = Number(it.lineTotal ?? (pr * q));
            ctx.fillText(q.toFixed(2), 210, y);
            ctx.fillText(mrp.toFixed(2), 252, y);
            ctx.fillText(pr.toFixed(2), 305, y);
            ctx.textAlign = "right";
            ctx.fillText(amt.toFixed(2), width - 24, y);
        });

        y += 18;
        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(width - 20, y);
        ctx.stroke();

        y += 22;
        ctx.textAlign = "left";
        ctx.font = "12.5px sans-serif";
        ctx.fillText("Total Qty : " + totalQty.toFixed(2), 24, y);
        ctx.textAlign = "right";
        ctx.fillText("Sub Tot. (Rs.)   " + netAmt.toFixed(2), width - 24, y);

        y += 26;
        ctx.font = "bold 16px sans-serif";
        ctx.fillText("Net Amount : (Rs.)   " + netAmt.toFixed(2), width - 24, y);

        if (savedAmt > 0) {
            y += 24;
            ctx.font = "bold 14px sans-serif";
            ctx.fillText("You Saved (Rs.)   " + savedAmt.toFixed(2), width - 24, y);
        }

        y += 28;
        ctx.textAlign = "left";
        ctx.font = "bold 14px sans-serif";
        ctx.fillText("CASH", 24, y);
        ctx.textAlign = "right";
        ctx.fillText(netAmt.toFixed(2), width - 24, y);

        y += 28;
        ctx.textAlign = "center";
        ctx.font = "12.5px sans-serif";
        ctx.fillText("Thank You. Visit again", width / 2, y);

        return canvas.toDataURL("image/png");
    }

    function renderQrCell(row) {
        const code = String(row.qrCode ?? "").trim();
        if (!code) return "";
        const pName = String(row.productName ?? "").trim();
        const batchId = String(row.batchId ?? "").trim();
        const mrp = String(row.mrp ?? "").trim();
        const sale = String(row.saleAmount ?? "").trim();
        const qrImageBase64 = String(row.qrImageBase64 ?? "").trim();
        return '<a href="javascript:void(0)" class="sr-qr-link sr-qr-trigger" ' +
            'data-qr="' + esc(code) + '" ' +
            'data-qrimagebase64="' + esc(qrImageBase64) + '" ' +
            'data-pname="' + esc(pName) + '" ' +
            'data-batch="' + esc(batchId) + '" ' +
            'data-mrp="' + esc(mrp) + '" ' +
            'data-sale="' + esc(sale) + '">' + esc(code) + '</a>';
    }

    function renderBillCell(row) {
        const bNo = String(row.billNumber ?? "").trim();
        if (!bNo) return "";
        return '<a href="javascript:void(0)" class="sr-bill-link sr-bill-trigger" data-bill="' + esc(bNo) + '">' + esc(bNo) + '</a>';
    }

    function updateProductFooter(list) {
        if ("${key}" !== "ProductDetails") return;
        const rows = Array.isArray(list) ? list : [];
        const distinctCount = (field) => {
            const set = new Set();
            rows.forEach((r) => {
                const v = String(r[field] ?? "").trim();
                if (v) set.add(v);
            });
            return set.size;
        };
        const sumField = (field) => rows.reduce((acc, r) => {
            const n = Number(r[field]);
            return acc + (Number.isFinite(n) ? n : 0);
        }, 0);

        const elBatch = document.getElementById("srTotBatch");
        const elQr = document.getElementById("srTotQr");
        const elName = document.getElementById("srTotName");
        const elCat = document.getElementById("srTotCat");
        const elBrand = document.getElementById("srTotBrand");
        const elSup = document.getElementById("srTotSupplier");
        const elInv = document.getElementById("srTotInvoice");
        const elMrp = document.getElementById("srTotMrp");
        const elSale = document.getElementById("srTotSale");

        if (elBatch) elBatch.textContent = " " + distinctCount("batchId");
        if (elQr) elQr.textContent = " " + distinctCount("qrCode");
        if (elName) elName.textContent = " " + distinctCount("productName");
        if (elCat) elCat.textContent = " " + distinctCount("categoryName");
        if (elBrand) elBrand.textContent = " " + distinctCount("brandName");
        if (elSup) elSup.textContent = " " + distinctCount("supplierName");
        if (elInv) elInv.textContent = " " + distinctCount("invoiceNo");
        if (elMrp) elMrp.textContent = sumField("mrp").toFixed(2);
        if (elSale) elSale.textContent = sumField("saleAmount").toFixed(2);
    }

    function printAllQrSheetFromTable() {
        const triggers = Array.from(tb.querySelectorAll("a.sr-qr-trigger[data-qrimagebase64]"));
        if (triggers.length === 0) {
            alert("No QR images found to print.");
            return;
        }

        const cardsHtml = triggers.map((el) => {
            const rawImg = (el.getAttribute("data-qrimagebase64") || "").trim();
            if (!rawImg) return "";
            const imgSrc = rawImg.startsWith("data:image") ? rawImg : ("data:image/png;base64," + rawImg);
            const qr = el.getAttribute("data-qr") || "";
            const pname = el.getAttribute("data-pname") || "";
            const mrp = el.getAttribute("data-mrp") || "";
            const sale = el.getAttribute("data-sale") || "";

            return '<div class="qr-card">' +
                '<img src="' + esc(imgSrc) + '" alt="QR ' + esc(qr) + '">' +
                '<div class="qr-name">' + esc(pname) + '</div>' +
                '<div class="qr-code">' + esc(qr) + '</div>' +
                '<div class="qr-price">MRP: ₹' + esc(mrp) + ' | Sale: ₹' + esc(sale) + '</div>' +
            '</div>';
        }).join("");

        const win = window.open("", "_blank", "width=860,height=720");
        if (!win) {
            alert("Popup blocked. Please allow popups to print QR codes.");
            return;
        }

        win.document.write(
            '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>All QR Codes - A4 Print</title>' +
            '<style>' +
            '@page { size: A4 portrait; margin: 10mm; }' +
            'body { font-family: Arial, sans-serif; margin: 0; padding: 8px; color: #111827; }' +
            '.toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; font-size: 13px; font-weight: 700; }' +
            '.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }' +
            '.qr-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; text-align: center; page-break-inside: avoid; break-inside: avoid; }' +
            '.qr-card img { width: 120px; height: 120px; object-fit: contain; display: block; margin: 0 auto 6px; }' +
            '.qr-name { font-size: 11px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
            '.qr-code { font-size: 10px; color: #374151; margin-top: 2px; word-break: break-all; }' +
            '.qr-price { font-size: 10.5px; font-weight: 700; margin-top: 3px; }' +
            '@media print { .no-print { display: none; } }' +
            '</style></head><body>' +
            '<div class="toolbar"><span>Total QR Codes: ' + triggers.length + '</span>' +
            '<button type="button" class="no-print" onclick="window.print()">Print A4 Sheet</button></div>' +
            '<div class="grid">' + cardsHtml + '</div>' +
            '<script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };<\/script>' +
            '</body></html>'
        );
        win.document.close();
    }

    async function openQrModal(info) {
        if (!modalEl || !info) return;
        const code = String(info.qrCode ?? "").trim();
        if (!code) return;
        const pName = String(info.productName ?? "").trim();
        const rawImg = String(info.qrImageBase64 ?? "").trim();

        modalTitle.textContent = pName ? (pName + " - QR") : "QR Code";
        modalCode.textContent = code;
        modalImg.removeAttribute("src");
        modalEl.classList.add("open");

        if (rawImg) {
            modalImg.src = rawImg.startsWith("data:image")
                ? rawImg
                : "data:image/png;base64," + rawImg;
        } else {
            alert("QR image attribute nahi mila.");
            modalEl.classList.remove("open");
        }
    }

    function openBillModal(billNo) {
        if (!billModalEl || !billNo) return;
        let savedImg = null;
        try {
            savedImg = localStorage.getItem("cmart_bill_img_" + String(billNo));
        } catch (_) {}

        if (!savedImg) {
            const matchingRows = allRows.filter((r) => String(r.billNumber ?? "").trim() === String(billNo).trim());
            const firstRow = matchingRows[0] || {};
            savedImg = generateBillReceiptDataUrl({
                billNumber: billNo,
                billDate: firstRow.billDate || "",
                cashier: "admin",
                items: matchingRows,
                totalAmount: firstRow.billTotal
            });
            try {
                localStorage.setItem("cmart_bill_img_" + String(billNo), savedImg);
            } catch (_) {}
        }

        billModalTitle.textContent = "Bill #" + String(billNo) + " Image";
        billModalImg.src = savedImg;
        if (billDownloadLink) {
            billDownloadLink.href = savedImg;
            billDownloadLink.download = "Bill-" + String(billNo) + ".png";
        }
        billModalEl.classList.add("open");
    }

    if (modalCloseBtn && modalEl) {
        modalCloseBtn.addEventListener("click", () => modalEl.classList.remove("open"));
        modalEl.addEventListener("click", (e) => {
            if (e.target === modalEl) modalEl.classList.remove("open");
        });
    }
    if (modalPrintBtn && modalImg && modalCode) {
        modalPrintBtn.addEventListener("click", () => {
            if (!modalImg.src) return;
            const win = window.open("", "_blank", "width=360,height=420");
            if (!win) return;
            win.document.write('<html><body style="font-family:sans-serif;text-align:center;padding:20px;">' +
                '<h3>' + esc(modalTitle.textContent) + '</h3>' +
                '<img src="' + modalImg.src + '" style="width:200px;height:200px;">' +
                '<div style="margin-top:10px;font-weight:bold;">' + esc(modalCode.textContent) + '</div>' +
                '<script>window.onload=function(){window.print();window.close();};<\/script></body></html>');
            win.document.close();
        });
    }

    if (billCloseBtn && billModalEl) {
        billCloseBtn.addEventListener("click", () => billModalEl.classList.remove("open"));
        billModalEl.addEventListener("click", (e) => {
            if (e.target === billModalEl) billModalEl.classList.remove("open");
        });
    }
    if (billPrintBtn && billModalImg) {
        billPrintBtn.addEventListener("click", () => {
            if (!billModalImg.src) return;
            const win = window.open("", "_blank", "width=460,height=640");
            if (!win) return;
            win.document.write('<html><body style="margin:0;padding:16px;text-align:center;font-family:sans-serif;">' +
                '<img src="' + billModalImg.src + '" style="max-width:100%;height:auto;">' +
                '<script>window.onload=function(){window.print();window.close();};<\/script></body></html>');
            win.document.close();
        });
    }

    tb.addEventListener("click", (e) => {
        const qrTrigger = e.target.closest(".sr-qr-trigger");
        if (qrTrigger) {
            e.preventDefault();
            openQrModal({
                qrCode: qrTrigger.getAttribute("data-qr") || "",
                qrImageBase64: qrTrigger.getAttribute("data-qrimagebase64") || qrTrigger.dataset.qrimagebase64 || "",
                productName: qrTrigger.getAttribute("data-pname") || "",
                batchId: qrTrigger.getAttribute("data-batch") || "",
                mrp: qrTrigger.getAttribute("data-mrp") || "",
                saleAmount: qrTrigger.getAttribute("data-sale") || ""
            });
            return;
        }
        const billTrigger = e.target.closest(".sr-bill-trigger");
        if (billTrigger) {
            e.preventDefault();
            openBillModal(billTrigger.getAttribute("data-bill") || "");
        }
    });

    function drawRows(list) {
        tb.innerHTML = "";
        if (!Array.isArray(list) || list.length === 0) {
            tb.innerHTML = '<tr><td colspan="${spec.headers.length}">No records found.</td></tr>';
            updateProductFooter([]);
            return;
        }
        list.forEach((r, idx) => {
            const tr = document.createElement("tr");
            tr.innerHTML = \`${tds}\`;
            tb.appendChild(tr);
        });
        updateProductFooter(list);
    }

    function applyQrFilter() {
        if (!qrInp) {
            drawRows(allRows);
            return;
        }
        const raw = (qrInp.value || "").trim().toLowerCase();
        if (!raw) {
            drawRows(allRows);
            return;
        }
        const filtered = allRows.filter((r) => {
            const qrVal = String(r.qrCode ?? "").toLowerCase();
            const batchVal = String(r.batchId ?? "").toLowerCase();
            const nameVal = String(r.productName ?? "").toLowerCase();
            return qrVal.includes(raw) || batchVal.includes(raw) || nameVal.includes(raw);
        });
        drawRows(filtered);
    }

    if (qrBtn) qrBtn.addEventListener("click", applyQrFilter);
    if (qrInp) {
        qrInp.addEventListener("input", applyQrFilter);
        qrInp.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                applyQrFilter();
            }
        });
    }
    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            if (qrInp) qrInp.value = "";
            drawRows(allRows);
            if (qrInp) qrInp.focus();
        });
    }

    if (printBtn) {
        printBtn.addEventListener("click", () => {
            printAllQrSheetFromTable();
        });
    }

    try {
        const r = await fetch("${spec.api}", { credentials: "same-origin" });
        if (!r.ok) {
            m.style.display = "block";
            m.textContent = "Endpoint not available (" + r.status + ")";
            return;
        }
        const rows = await r.json();
        allRows = Array.isArray(rows) ? rows : [];
        applyQrFilter();
    } catch (err) {
        m.style.display = "block";
        m.textContent = "Load error: " + err.message;
    }
})();`;

        window.CmartApi.applyStyles("cmart-sales-report-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { hasPage, mount };
})();