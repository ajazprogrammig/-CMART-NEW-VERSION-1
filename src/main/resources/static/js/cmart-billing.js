window.CmartBillingModule = (() => {
    function mount(viewPort) {
        const css = `
.bil-card { background: #ffffff; border-radius: 12px; padding: 24px 28px; box-shadow: 0 6px 22px rgba(15, 23, 42, 0.07); }
.bil-card h2 { font-size: 22px; margin: 0 0 6px; color: #111827; }
.bil-sub { font-size: 13px; color: #4b5563; margin-bottom: 18px; }
.bil-scan-bar { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 18px; }
.bil-scan-inp { flex: 1; min-width: 240px; padding: 10px 13px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; }
.bil-btn-add { background: #2563eb; color: #ffffff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; cursor: pointer; }
.bil-btn-sell { background: #059669; color: #ffffff; border: none; padding: 11px 22px; border-radius: 8px; font-weight: 600; cursor: pointer; margin-top: 16px; }
.bil-tbl { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
.bil-tbl th, .bil-tbl td { padding: 9px 10px; border-bottom: 1px solid #e5e7eb; text-align: left; }
.bil-tbl th { background: #f8fafc; font-weight: 700; }
.bil-total-box { margin-top: 14px; font-size: 16px; font-weight: 700; color: #111827; text-align: right; }
.bil-msg { margin-top: 14px; padding: 10px 14px; border-radius: 8px; font-size: 13px; background: #ecfdf5; color: #065f46; display: none; }
.bil-msg.err { background: #fee2e2; color: #991b1b; }
.bil-img-box { margin-top: 18px; padding: 16px; border: 1px solid #cbd5e1; border-radius: 10px; background: #f8fafc; display: none; }
.bil-img-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; font-weight: 700; color: #111827; }
.bil-img-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.bil-btn-sm { background: #2563eb; color: #ffffff; border: none; padding: 7px 13px; border-radius: 7px; font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-block; }
.bil-btn-sm.sec { background: #475569; }
.bil-img-preview { max-width: 100%; width: 420px; height: auto; display: block; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 6px; background: #ffffff; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08); }
`;

        const html = `
<div class="bil-card">
    <h2>QR Code Billing &amp; Sale</h2>
    <p class="bil-sub">QR code scan/enter karein, item bill mein jodein, aur sale complete karein (<code>sale</code>, <code>sale_details</code>, <code>bill_counter</code>).</p>
    <div class="bil-scan-bar">
        <input id="bilQrInput" class="bil-scan-inp" type="text" placeholder="Scan or enter product QR code..." autofocus>
        <input id="bilQtyInput" class="bil-scan-inp" style="max-width:110px;" type="number" min="1" value="1">
        <button type="button" id="bilAddBtn" class="bil-btn-add">Scan / Add</button>
    </div>
    <table class="bil-tbl">
        <thead>
            <tr><th>QR Code</th><th>Product ID</th><th>Product Name</th><th>MRP</th><th>Sale Price</th><th>Qty</th><th>Line Total</th><th>Action</th></tr>
        </thead>
        <tbody id="bilCartBody"><tr><td colspan="8">No items scanned yet.</td></tr></tbody>
    </table>
    <div id="bilTotal" class="bil-total-box">Bill Total: ₹0.00</div>
    <button type="button" id="bilCheckoutBtn" class="bil-btn-sell">Complete Sale &amp; Save Bill</button>
    <div id="bilMsg" class="bil-msg"></div>
    <div id="bilImgBox" class="bil-img-box">
        <div class="bil-img-head">
            <span id="bilImgTitle">Saved Bill Image</span>
            <div class="bil-img-actions">
                <a id="bilDownloadLink" class="bil-btn-sm" download="bill.png">Download Image</a>
                <button type="button" id="bilPrintBtn" class="bil-btn-sm sec">Print Bill</button>
            </div>
        </div>
        <img id="bilReceiptImg" class="bil-img-preview" src="" alt="Bill Receipt Image">
    </div>
</div>`;

        const js = `
(() => {
    const qrInp = document.getElementById("bilQrInput");
    const qtyInp = document.getElementById("bilQtyInput");
    const addBtn = document.getElementById("bilAddBtn");
    const sellBtn = document.getElementById("bilCheckoutBtn");
    const tbody = document.getElementById("bilCartBody");
    const totalEl = document.getElementById("bilTotal");
    const msgEl = document.getElementById("bilMsg");
    const imgBox = document.getElementById("bilImgBox");
    const imgTitle = document.getElementById("bilImgTitle");
    const receiptImg = document.getElementById("bilReceiptImg");
    const downloadLink = document.getElementById("bilDownloadLink");
    const printBtn = document.getElementById("bilPrintBtn");
    const esc = window.CmartApi.escapeHtml;
    const cart = [];

    const showMsg = (txt, isErr = false) => {
        msgEl.style.display = "block";
        msgEl.className = isErr ? "bil-msg err" : "bil-msg";
        msgEl.textContent = txt;
    };

    function saveBillImage(billNumber, imgDataUrl) {
        if (!billNumber || !imgDataUrl) return;
        try {
            localStorage.setItem("cmart_bill_img_" + String(billNumber), imgDataUrl);
        } catch (_) {}
    }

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
        ctx.fillText("Date : " + String(billDate || new Date().toLocaleString("en-IN")), width - 24, y);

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

    function showBillImage(billNumber, dataUrl) {
        if (!imgBox || !receiptImg || !dataUrl) return;
        receiptImg.src = dataUrl;
        imgTitle.textContent = "Bill #" + String(billNumber ?? "") + " Image";
        downloadLink.href = dataUrl;
        downloadLink.download = "Bill-" + String(billNumber ?? "receipt") + ".png";
        imgBox.style.display = "block";
    }

    if (printBtn && receiptImg) {
        printBtn.addEventListener("click", () => {
            if (!receiptImg.src) return;
            const win = window.open("", "_blank", "width=460,height=640");
            if (!win) return;
            win.document.write('<html><body style="margin:0;padding:16px;text-align:center;font-family:sans-serif;">' +
                '<img src="' + receiptImg.src + '" style="max-width:100%;height:auto;">' +
                '<script>window.onload=function(){window.print();window.close();};<\/script></body></html>');
            win.document.close();
        });
    }

    function renderCart() {
        if (cart.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8">No items scanned yet.</td></tr>';
            totalEl.textContent = "Bill Total: ₹0.00";
            return;
        }
        let sum = 0;
        tbody.innerHTML = cart.map((it, idx) => {
            const line = Number(it.salePrice) * Number(it.quantity);
            sum += line;
            return \`<tr>
                <td>\${esc(it.qrCode)}</td>
                <td>\${esc(it.productId)}</td>
                <td>\${esc(it.productName)}</td>
                <td>\${Number(it.mrp).toFixed(2)}</td>
                <td>\${Number(it.salePrice).toFixed(2)}</td>
                <td>\${it.quantity}</td>
                <td>\${line.toFixed(2)}</td>
                <td><button type="button" data-rm="\${idx}">Remove</button></td>
            </tr>\`;
        }).join("");
        totalEl.textContent = "Bill Total: ₹" + sum.toFixed(2);
    }

    async function addScannedQr() {
        const code = qrInp.value.trim();
        const qty = Math.max(1, parseInt(qtyInp.value, 10) || 1);
        if (!code) return;

        const res = await fetch(\`/api/inventory-products/scan/\${encodeURIComponent(code)}\`, { credentials: "same-origin" });
        if (!res.ok) {
            showMsg("Scan failed (" + res.status + "): " + (await res.text()), true);
            return;
        }
        const prod = await res.json();
        const existing = cart.find((c) => c.qrCode === prod.qrCode);
        if (existing) {
            existing.quantity += qty;
        } else {
            cart.push({
                qrCode: prod.qrCode,
                productId: prod.productId,
                productName: prod.productName,
                mrp: Number(prod.mrp || 0),
                salePrice: Number(prod.salePrice || 0),
                quantity: qty
            });
        }
        qrInp.value = "";
        qtyInp.value = "1";
        qrInp.focus();
        renderCart();
    }

    addBtn.addEventListener("click", addScannedQr);
    qrInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); addScannedQr(); }
    });

    tbody.addEventListener("click", (e) => {
        const rm = e.target.getAttribute("data-rm");
        if (rm !== null) {
            cart.splice(Number(rm), 1);
            renderCart();
        }
    });

    sellBtn.addEventListener("click", async () => {
        if (cart.length === 0) {
            showMsg("Cart khali hai. Pehle QR code scan karein.", true);
            return;
        }
        const snapshotItems = cart.map((c) => ({ ...c }));
        const res = await window.CmartApi.requestJson("/api/sales", {
            method: "POST",
            body: JSON.stringify({ items: snapshotItems })
        });
        if (!res.ok) {
            showMsg("Sale failed (" + res.status + "): " + (await res.text()), true);
            return;
        }
        const saved = await res.json();
        const billNo = saved.billNumber;
        const imgUrl = generateBillReceiptDataUrl({
            billNumber: billNo,
            billDate: saved.billDate || new Date().toLocaleString("en-IN"),
            cashier: saved.cashier || "admin",
            items: snapshotItems,
            totalAmount: saved.totalAmount
        });
        saveBillImage(billNo, imgUrl);
        showBillImage(billNo, imgUrl);

        showMsg("Bill #" + billNo + " saved! Total Amount: ₹" + Number(saved.totalAmount).toFixed(2), false);
        cart.length = 0;
        renderCart();
    });
})();`;

        window.CmartApi.applyStyles("cmart-billing-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { mount };
})();