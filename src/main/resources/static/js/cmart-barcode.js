/*
window.CmartBarcodeModule = (() => {
    function mount(viewPort) {
        const css = `
.bc-wrap { max-width: 820px; margin: 0 auto; }
.bc-card { background: #ffffff; border-radius: 12px; padding: 28px 32px; box-shadow: 0 6px 24px rgba(15, 23, 42, 0.08); border: 1px solid #e5e7eb; }
.bc-title { text-align: center; font-size: 24px; font-weight: 700; color: #111827; margin-bottom: 24px; }
.bc-row { display: grid; grid-template-columns: 185px 1fr; align-items: center; gap: 14px; margin-bottom: 14px; }
.bc-row-top { align-items: flex-start; }
@media (max-width: 680px) { .bc-row { grid-template-columns: 1fr; gap: 6px; } }
.bc-label { font-size: 13.5px; font-weight: 600; color: #1f2937; margin: 0; }
.bc-control-wrap { position: relative; width: 100%; }
.bc-input { width: 100%; padding: 9.5px 12px; font-size: 13.5px; border: 1px solid #cbd5e1; border-radius: 7px; background: #ffffff; color: #111827; }
.bc-input::placeholder { color: #9ca3af; }
.bc-input:focus { outline: none; border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12); }
.bc-combo-btn { width: 100%; padding: 9.5px 12px; font-size: 13.5px; border: 1px solid #cbd5e1; border-radius: 7px; background: #ffffff; color: #111827; display: flex; align-items: center; justify-content: space-between; cursor: pointer; text-align: left; }
.bc-combo-btn:focus, .bc-combo-btn.open { outline: none; border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12); }
.bc-combo-arrow { font-size: 11px; color: #64748b; margin-left: 8px; }
.bc-combo-menu { display: none; position: absolute; top: calc(100% + 4px); left: 0; right: 0; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.14); z-index: 40; padding: 8px; }
.bc-combo-menu.open { display: block; }
.bc-combo-search { width: 100%; padding: 8px 10px; font-size: 13px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; color: #111827; margin-bottom: 6px; }
.bc-combo-search:focus { outline: none; border-color: #2563eb; background: #ffffff; }
.bc-combo-list { max-height: 190px; overflow-y: auto; }
.bc-combo-opt { padding: 8px 10px; font-size: 13px; border-radius: 6px; cursor: pointer; color: #111827; display: flex; justify-content: space-between; align-items: center; }
.bc-combo-opt:hover { background: #eff6ff; color: #1d4ed8; }
.bc-combo-opt.active { background: #dbeafe; font-weight: 600; color: #1e40af; }
.bc-combo-code { font-size: 11px; color: #0f766e; font-weight: 600; }
.bc-combo-empty { padding: 8px 10px; font-size: 12.5px; color: #6b7280; }
.bc-code-text { font-size: 12px; font-weight: 600; color: #0d9488; margin-top: 4px; }
.bc-dt-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
@media (max-width: 760px) { .bc-dt-grid { grid-template-columns: 1fr; } }
.bc-dt-item label { display: block; font-size: 11.5px; font-weight: 600; color: #4b5563; margin-bottom: 4px; }
.bc-btn-row { display: flex; gap: 12px; margin-top: 10px; }
.bc-submit-btn { flex: 1; background: #1d6ef2; color: #ffffff; border: none; padding: 12px 20px; border-radius: 8px; font-size: 14.5px; font-weight: 600; cursor: pointer; }
.bc-submit-btn:hover:not(:disabled) { background: #1558c7; }
.bc-save-btn { background: #059669; color: #ffffff; border: none; padding: 12px 20px; border-radius: 8px; font-size: 14.5px; font-weight: 600; cursor: pointer; }
.bc-save-btn:hover:not(:disabled) { background: #047857; }
.bc-submit-btn:disabled, .bc-save-btn:disabled { opacity: 0.65; cursor: not-allowed; }
.bc-msg { margin-top: 16px; padding: 11px 14px; border-radius: 8px; font-size: 13px; background: #ecfdf5; color: #065f46; display: none; word-break: break-word; }
.bc-msg.err { background: #fee2e2; color: #991b1b; }
.bc-preview { margin-top: 18px; padding: 16px; border: 1px solid #e5e7eb; border-radius: 10px; background: #f8fafc; display: none; }
.bc-meta { font-size: 13px; color: #1f2937; line-height: 1.65; margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; }
.bc-qr-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(145px, 1fr)); gap: 12px; }
.bc-qr-box { text-align: center; background: #ffffff; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
.bc-qr-box img { width: 104px; height: 104px; display: block; margin: 0 auto; }
.bc-qr-code { font-size: 11px; font-weight: 600; margin-top: 6px; color: #111827; word-break: break-all; }
`;

        const html = `
<div class="bc-wrap">
    <div class="bc-card">
        <h2 class="bc-title">Product QR Code Generator</h2>
        <form id="bcGenForm">
            <div class="bc-row">
                <label class="bc-label" for="bcProductName">Product Name *</label>
                <div class="bc-control-wrap"><input id="bcProductName" class="bc-input" type="text" placeholder="Enter product name" required></div>
            </div>
            <div class="bc-row bc-row-top">
                <label class="bc-label" for="bcCategoryBtn">Category</label>
                <div class="bc-control-wrap">
                    <button type="button" id="bcCategoryBtn" class="bc-combo-btn"><span id="bcCategoryLabel">N/A</span><span class="bc-combo-arrow">▼</span></button>
                    <input type="hidden" id="bcCategoryValue" value="">
                    <input type="hidden" id="bcCategoryCodeVal" value="N/A">
                    <div id="bcCategoryMenu" class="bc-combo-menu">
                        <input type="text" id="bcCategorySearch" class="bc-combo-search" placeholder="Search category...">
                        <div id="bcCategoryList" class="bc-combo-list"></div>
                    </div>
                    <div id="bcCategoryCode" class="bc-code-text">Code: N/A</div>
                </div>
            </div>
            <div class="bc-row bc-row-top">
                <label class="bc-label" for="bcBrandBtn">Brand</label>
                <div class="bc-control-wrap">
                    <button type="button" id="bcBrandBtn" class="bc-combo-btn"><span id="bcBrandLabel">N/A</span><span class="bc-combo-arrow">▼</span></button>
                    <input type="hidden" id="bcBrandValue" value="">
                    <input type="hidden" id="bcBrandCodeVal" value="N/A">
                    <div id="bcBrandMenu" class="bc-combo-menu">
                        <input type="text" id="bcBrandSearch" class="bc-combo-search" placeholder="Search brand...">
                        <div id="bcBrandList" class="bc-combo-list"></div>
                    </div>
                    <div id="bcBrandCode" class="bc-code-text">Code: N/A</div>
                </div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcSupplierBtn">Supplier Name</label>
                <div class="bc-control-wrap">
                    <button type="button" id="bcSupplierBtn" class="bc-combo-btn"><span id="bcSupplierLabel">-- Select Supplier --</span><span class="bc-combo-arrow">▼</span></button>
                    <input type="hidden" id="bcSupplierValue" value="">
                    <div id="bcSupplierMenu" class="bc-combo-menu">
                        <input type="text" id="bcSupplierSearch" class="bc-combo-search" placeholder="Search supplier...">
                        <div id="bcSupplierList" class="bc-combo-list"></div>
                    </div>
                </div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcInvoiceNo">Invoice No</label>
                <div class="bc-control-wrap"><input id="bcInvoiceNo" class="bc-input" type="text" placeholder="Enter invoice number"></div>
            </div>
            <div class="bc-row bc-row-top">
                <label class="bc-label">Date &amp; Time</label>
                <div class="bc-control-wrap">
                    <div class="bc-dt-grid">
                        <div class="bc-dt-item"><label for="bcPurchaseDt">Purchase DateTime</label><input id="bcPurchaseDt" class="bc-input" type="datetime-local"></div>
                        <div class="bc-dt-item"><label for="bcMfgDt">Manufacturing DateTime</label><input id="bcMfgDt" class="bc-input" type="datetime-local"></div>
                        <div class="bc-dt-item"><label for="bcExpiryDt">Expiry DateTime</label><input id="bcExpiryDt" class="bc-input" type="datetime-local"></div>
                    </div>
                </div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcQty">Number Of Product</label>
                <div class="bc-control-wrap"><input id="bcQty" class="bc-input" type="number" step="1" min="1" placeholder="1"></div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcPurchaseAmt">Purchase Amount</label>
                <div class="bc-control-wrap"><input id="bcPurchaseAmt" class="bc-input" type="number" step="0.01" placeholder="0.00"></div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcProfitPct">Profit Percentage(%)</label>
                <div class="bc-control-wrap"><input id="bcProfitPct" class="bc-input" type="number" step="0.01" placeholder="0.00"></div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcMrp">MRP</label>
                <div class="bc-control-wrap"><input id="bcMrp" class="bc-input" type="number" step="0.01" placeholder="0.00"></div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcDiscountPct">Discount(%) On MRP</label>
                <div class="bc-control-wrap"><input id="bcDiscountPct" class="bc-input" type="number" step="0.01" placeholder="0.00"></div>
            </div>
            <div class="bc-row">
                <label class="bc-label" for="bcSaleAmt">Sale Amount</label>
                <div class="bc-control-wrap"><input id="bcSaleAmt" class="bc-input" type="number" step="0.01" placeholder="0.00"></div>
            </div>
            <div class="bc-row">
                <div class="bc-label"></div>
                <div class="bc-control-wrap">
                    <div class="bc-btn-row">
                        <button type="submit" id="bcGenBtn" class="bc-submit-btn">Generate &amp; Save RQ-Code</button>
                        <button type="button" id="bcprintBtn" class="bc-submit-btn">Print RQ-Code</button>
                    </div>
                </div>
            </div>
        </form>
        <div id="bcMsg" class="bc-msg"></div>
        <div id="bcPreview" class="bc-preview"></div>
    </div>
</div>`;

        const js = `
(async () => {
    const invoiceInput = document.getElementById("bcInvoiceNo");
    const purchaseDtInput = document.getElementById("bcPurchaseDt");
    const mfgDtInput = document.getElementById("bcMfgDt");
    const expiryDtInput = document.getElementById("bcExpiryDt");
    const qtyInput = document.getElementById("bcQty");
    const purchaseInput = document.getElementById("bcPurchaseAmt");
    const profitInput = document.getElementById("bcProfitPct");
    const mrpInput = document.getElementById("bcMrp");
    const discountInput = document.getElementById("bcDiscountPct");
    const saleInput = document.getElementById("bcSaleAmt");
    const form = document.getElementById("bcGenForm");
    const genBtn = document.getElementById("bcGenBtn");
    const saveBtn = document.getElementById("bcSaveBtn");
    const printBtn = document.getElementById("bcprintBtn");
    const msgEl = document.getElementById("bcMsg");
    const previewEl = document.getElementById("bcPreview");

    const esc = window.CmartApi.escapeHtml;
    const norm = (v) => String(v ?? "").trim().toLowerCase();
    const fmt2 = (num) => (Number.isFinite(Number(num)) ? Number(num).toFixed(2) : "0.00");

    let lastSavedBatch = null;
    let isSaving = false;
    let inFlightKey = null;

    function createSearchDropdown({ btnId, menuId, searchId, listId, labelId, valueId, codeLabelId, codeValId, emptyText, showCode }) {
        const btn = document.getElementById(btnId);
        const menu = document.getElementById(menuId);
        const search = document.getElementById(searchId);
        const list = document.getElementById(listId);
        const labelEl = document.getElementById(labelId);
        const valueEl = document.getElementById(valueId);
        const codeLabelEl = codeLabelId ? document.getElementById(codeLabelId) : null;
        const codeValEl = codeValId ? document.getElementById(codeValId) : null;
        let allItems = [];

        function renderOptions() {
            const q = norm(search.value);
            const seen = new Set();
            const distinct = [];
            allItems.forEach((it) => {
                const k = norm(it.value);
                if (!k || seen.has(k)) return;
                const hay = norm(it.label) + " " + norm(it.code || "") + " " + k;
                if (q && !hay.includes(q)) return;
                seen.add(k);
                distinct.push(it);
            });
            list.innerHTML = "";
            const clearOpt = document.createElement("div");
            clearOpt.className = "bc-combo-opt" + (!valueEl.value ? " active" : "");
            clearOpt.textContent = emptyText;
            clearOpt.addEventListener("click", () => selectItem(null));
            list.appendChild(clearOpt);

            if (distinct.length === 0) {
                const emptyDiv = document.createElement("div");
                emptyDiv.className = "bc-combo-empty";
                emptyDiv.textContent = "No matching record found.";
                list.appendChild(emptyDiv);
                return;
            }
            distinct.forEach((it) => {
                const opt = document.createElement("div");
                opt.className = "bc-combo-opt" + (norm(valueEl.value) === norm(it.value) ? " active" : "");
                opt.innerHTML = \`<span>\${esc(it.label)}</span>\${showCode && it.code ? \`<span class="bc-combo-code">\${esc(it.code)}</span>\` : ""}\`;
                opt.addEventListener("click", () => selectItem(it));
                list.appendChild(opt);
            });
        }

        function selectItem(it) {
            if (!it) {
                valueEl.value = "";
                labelEl.textContent = emptyText;
                if (codeLabelEl) codeLabelEl.textContent = "Code: N/A";
                if (codeValEl) codeValEl.value = "N/A";
            } else {
                valueEl.value = it.value;
                labelEl.textContent = it.label;
                const c = it.code || "N/A";
                if (codeLabelEl) codeLabelEl.textContent = "Code: " + c;
                if (codeValEl) codeValEl.value = c;
            }
            close();
            renderOptions();
        }

        function open() {
            document.querySelectorAll(".bc-combo-menu.open").forEach((m) => { if (m !== menu) m.classList.remove("open"); });
            document.querySelectorAll(".bc-combo-btn.open").forEach((b) => { if (b !== btn) b.classList.remove("open"); });
            menu.classList.add("open");
            btn.classList.add("open");
            search.value = "";
            renderOptions();
            setTimeout(() => search.focus(), 10);
        }

        function close() {
            menu.classList.remove("open");
            btn.classList.remove("open");
        }

        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (menu.classList.contains("open")) close();
            else open();
        });
        menu.addEventListener("click", (e) => e.stopPropagation());
        search.addEventListener("input", renderOptions);

        return { setItems(items) { allItems = Array.isArray(items) ? items : []; renderOptions(); }, close };
    }

    const catCombo = createSearchDropdown({ btnId: "bcCategoryBtn", menuId: "bcCategoryMenu", searchId: "bcCategorySearch", listId: "bcCategoryList", labelId: "bcCategoryLabel", valueId: "bcCategoryValue", codeLabelId: "bcCategoryCode", codeValId: "bcCategoryCodeVal", emptyText: "N/A", showCode: true });
    const brandCombo = createSearchDropdown({ btnId: "bcBrandBtn", menuId: "bcBrandMenu", searchId: "bcBrandSearch", listId: "bcBrandList", labelId: "bcBrandLabel", valueId: "bcBrandValue", codeLabelId: "bcBrandCode", codeValId: "bcBrandCodeVal", emptyText: "N/A", showCode: true });
    const supCombo = createSearchDropdown({ btnId: "bcSupplierBtn", menuId: "bcSupplierMenu", searchId: "bcSupplierSearch", listId: "bcSupplierList", labelId: "bcSupplierLabel", valueId: "bcSupplierValue", emptyText: "-- Select Supplier --", showCode: false });

    document.addEventListener("click", () => { catCombo.close(); brandCombo.close(); supCombo.close(); });

    let manualMrpOverride = false;
    let manualSaleOverride = false;

    const showBcMsg = (text, isErr = false) => {
        msgEl.style.display = "block";
        msgEl.className = isErr ? "bc-msg err" : "bc-msg";
        msgEl.textContent = text;
    };

    function recalcMrp() {
        if (manualMrpOverride) return;
        const p = parseFloat(purchaseInput.value);
        const prof = parseFloat(profitInput.value);
        if (!Number.isFinite(p) && !Number.isFinite(prof)) { mrpInput.value = ""; recalcSale(); return; }
        mrpInput.value = fmt2((Number.isFinite(p) ? p : 0) + ((Number.isFinite(p) ? p : 0) * (Number.isFinite(prof) ? prof : 0)) / 100);
        recalcSale();
    }

    function recalcSale() {
        if (manualSaleOverride) return;
        const m = parseFloat(mrpInput.value);
        const disc = parseFloat(discountInput.value);
        if (!Number.isFinite(m) && !Number.isFinite(disc)) { saleInput.value = ""; return; }
        saleInput.value = fmt2(Math.max(0, (Number.isFinite(m) ? m : 0) - ((Number.isFinite(m) ? m : 0) * (Number.isFinite(disc) ? disc : 0)) / 100));
    }

    purchaseInput.addEventListener("input", () => { manualMrpOverride = false; recalcMrp(); });
    profitInput.addEventListener("input", () => { manualMrpOverride = false; recalcMrp(); });
    mrpInput.addEventListener("input", () => { manualMrpOverride = true; manualSaleOverride = false; recalcSale(); });
    discountInput.addEventListener("input", () => { manualSaleOverride = false; recalcSale(); });
    saleInput.addEventListener("input", () => { manualSaleOverride = true; });

    function makeQrDataUrl(text) {
        const value = String(text || "").trim();
        if (!value) return "";
        const size = 25;
        const grid = Array.from({ length: size }, () => Array(size).fill(false));
        const drawFinder = (r0, c0) => {
            for (let r = -1; r <= 7; r++) {
                for (let c = -1; c <= 7; c++) {
                    const rr = r0 + r, cc = c0 + c;
                    if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
                    const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
                    const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
                    const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
                    grid[rr][cc] = inOuter && (inBorder || inCenter);
                }
            }
        };
        drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
        let hash = 2166136261;
        for (let i = 0; i < value.length; i++) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619); }
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if ((r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8)) continue;
                hash ^= (r * 31 + c * 17 + value.charCodeAt(c % value.length));
                hash = Math.imul(hash, 16777619);
                grid[r][c] = ((hash >>> ((r + c) % 24)) & 1) === 1;
            }
        }
        const scale = 6, pad = 12;
        const canvas = document.createElement("canvas");
        canvas.width = size * scale + pad * 2; canvas.height = size * scale + pad * 2;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#111827";
        for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (grid[r][c]) ctx.fillRect(pad + c * scale, pad + r * scale, scale, scale);
        return canvas.toDataURL("image/png");
    }

    async function loadDropdowns() {
        try {
            const cRes = await fetch("/api/categories", { credentials: "same-origin" });
            if (cRes.ok) {
                const cList = await cRes.json();
                catCombo.setItems((Array.isArray(cList) ? cList : []).map((c) => {
                    const name = String(c.categoryName ?? c.name ?? "").trim();
                    return name ? { value: name, label: name, code: c.categoryCode ?? c.code ?? "N/A" } : null;
                }).filter(Boolean));
            }
        } catch (_) { catCombo.setItems([]); }

        try {
            const bRes = await fetch("/api/brands", { credentials: "same-origin" });
            if (bRes.ok) {
                const bList = await bRes.json();
                brandCombo.setItems((Array.isArray(bList) ? bList : []).map((b) => {
                    const name = String(b.brandName ?? b.name ?? "").trim();
                    return name ? { value: name, label: name, code: b.brandCode ?? b.code ?? "N/A" } : null;
                }).filter(Boolean));
            }
        } catch (_) { brandCombo.setItems([]); }

        try {
            const sRes = await fetch("/api/suppliers", { credentials: "same-origin" });
            if (sRes.ok) {
                const sList = await sRes.json();
                supCombo.setItems((Array.isArray(sList) ? sList : []).map((s) => {
                    const name = String(s.supplierName ?? s.name ?? "").trim();
                    if (!name) return null;
                    const code = s.supplierCode ?? "";
                    return { value: name, label: code ? (name + " (" + code + ")") : name, code };
                }).filter(Boolean));
            }
        } catch (_) { supCombo.setItems([]); }
    }

    async function persistBatchProducts(isManualSaveButton = false) {
        const productName = document.getElementById("bcProductName").value.trim();

        if (!productName) {
            showBcMsg("Product Name is required.", true);
            return;
        }

        const catVal = document.getElementById("bcCategoryValue").value.trim();
        const catCodeVal = document.getElementById("bcCategoryCodeVal").value.trim();
        const brandVal = document.getElementById("bcBrandValue").value.trim();
        const brandCodeVal = document.getElementById("bcBrandCodeVal").value.trim();
        const supplierName = document.getElementById("bcSupplierValue").value.trim() || null;

        const rawQty = parseInt(qtyInput.value, 10);
        const countToCreate = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;

        const purchaseAmount = Number(purchaseInput.value || 0);
        const profitPercentage = Number(profitInput.value || 0);
        const mrp = Number(mrpInput.value || (purchaseAmount + (purchaseAmount * profitPercentage) / 100));
        const discountPercentage = Number(discountInput.value || 0);
        const saleAmount = Number(saleInput.value || Math.max(0, mrp - (mrp * discountPercentage) / 100));
        const invoiceNo = invoiceInput.value.trim() || null;
        const purchaseDateTime = purchaseDtInput.value || null;
        const manufacturingDateTime = mfgDtInput.value || null;
        const expiryDateTime = expiryDtInput.value || null;

        const requestKey = JSON.stringify({
            productName,
            supplierName,
            invoiceNo,
            countToCreate,
            purchaseAmount,
            mrp,
            saleAmount
        });
        if (inFlightKey === requestKey) return;
        inFlightKey = requestKey;

        try {
            const res = await window.CmartApi.requestJson("/api/inventory-products/batch", {
                method: "POST",
                body: JSON.stringify({
                    productName,
                    categoryName: catVal || null,
                    categoryCode: catVal ? (catCodeVal || null) : null,
                    brandName: brandVal || null,
                    brandCode: brandVal ? (brandCodeVal || null) : null,
                    supplierName,
                    invoiceNo,
                    purchaseDateTime,
                    manufacturingDateTime,
                    expiryDateTime,
                    stockQty: countToCreate,
                    numberOfProduct: countToCreate,
                    purchaseAmount,
                    profitPercentage,
                    mrp,
                    discountPercentage,
                    saleAmount,
                    salePrice: saleAmount
                })
            });
            if (!res.ok) {
                showBcMsg("Save failed (" + res.status + "): " + (await res.text()), true);
                return;
            }
            const data = await res.json();
            const items = Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : [data]);
            lastSavedBatch = items;
            const qrCards = items.map((it, idx) => {
                const codeVal = String(it.qrCode || it.qrcode || it.barcodeValue || it.productCode || (Date.now() + "-" + (idx + 1)));
                const rawImg = it.qrImageBase64 || it.qrImage || "";
                const imgSrc = rawImg
                    ? (String(rawImg).startsWith("data:image") ? String(rawImg) : "data:image/png;base64," + String(rawImg))
                    : makeQrDataUrl(codeVal);
                return { codeVal, imgSrc };
            });

            showBcMsg(
                (isManualSaveButton ? "Saved to product, product_master & product_batch: " : "") +
                qrCards.length + " unique QR code(s) ready.",
                false
            );
            previewEl.style.display = "block";
            previewEl.innerHTML = \`
                <div class="bc-meta">
                    <div><strong>Product:</strong> \${esc(productName)} | <strong>Qty:</strong> \${qrCards.length}</div>
                    <div><strong>Supplier:</strong> \${esc(supplierName || "-")} | <strong>Invoice No:</strong> \${esc(invoiceNo || "-")}</div>
                    <div><strong>Purchase DT:</strong> \${esc(purchaseDateTime || "-")} | <strong>Mfg DT:</strong> \${esc(manufacturingDateTime || "-")} | <strong>Expiry DT:</strong> \${esc(expiryDateTime || "-")}</div>
                    <div><strong>Purchase:</strong> \${fmt2(purchaseAmount)} | <strong>Profit:</strong> \${fmt2(profitPercentage)}% | <strong>MRP:</strong> \${fmt2(mrp)} | <strong>Discount:</strong> \${fmt2(discountPercentage)}% | <strong>Sale:</strong> \${fmt2(saleAmount)}</div>
                </div>
                <div class="bc-qr-grid">
                    \${qrCards.map((card) => \`
                        <div class="bc-qr-box">
                            <img src="\${esc(card.imgSrc)}" alt="QR \${esc(card.codeVal)}">
                            <div class="bc-qr-code">\${esc(card.codeVal)}</div>
                        </div>
                    \`).join("")}
                </div>
            \`;
        } catch (err) {
            showBcMsg("Network error: " + err.message, true);
        } finally {
            inFlightKey = null;
        }
    }

    async function handleSaveOrGenerate(e, isManualSaveButton) {
        if (e && typeof e.preventDefault === "function") {
            e.preventDefault();
        }
        if (isSaving) return;
        isSaving = true;

        if (genBtn) genBtn.disabled = true;
        if (saveBtn) saveBtn.disabled = true;

        try {
            await persistBatchProducts(isManualSaveButton);
        } finally {
            isSaving = false;
            if (genBtn) genBtn.disabled = false;
            if (saveBtn) saveBtn.disabled = false;
        }
    }

    function collectQrCardsForPrint() {
        const previewBoxes = previewEl ? Array.from(previewEl.querySelectorAll(".bc-qr-box")) : [];
        if (previewBoxes.length > 0) {
            return previewBoxes.map((box, i) => {
                const img = box.querySelector("img");
                const codeText = (box.querySelector(".bc-qr-code")?.textContent || "").trim() || ("QR-" + (i + 1));
                const src = img?.getAttribute("src") || makeQrDataUrl(codeText);
                return { codeVal: codeText, imgSrc: src };
            });
        }

        if (Array.isArray(lastSavedBatch) && lastSavedBatch.length > 0) {
            return lastSavedBatch.map((it, idx) => {
                const codeVal = String(it.qrCode || it.qrcode || it.barcodeValue || it.productCode || (Date.now() + "-" + (idx + 1)));
                const rawImg = it.qrImageBase64 || it.qrImage || "";
                const imgSrc = rawImg
                    ? (String(rawImg).startsWith("data:image") ? String(rawImg) : "data:image/png;base64," + String(rawImg))
                    : makeQrDataUrl(codeVal);
                return { codeVal, imgSrc };
            });
        }

        const pName = document.getElementById("bcProductName")?.value.trim() || "Product";
        const mrpVal = fmt2(Number(mrpInput?.value || 0));
        const saleVal = fmt2(Number(saleInput?.value || 0));
        const rawQty = parseInt(qtyInput?.value, 10);
        const count = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
        const stamp = Date.now();

        return Array.from({ length: count }, (_, idx) => {
            const codeVal = \`\${stamp}-\${idx + 1}\`;
            const payload = JSON.stringify({ product: pName, code: codeVal, mrp: mrpVal, sale: saleVal });
            return {
                codeVal: \`\${pName} | \${codeVal} | MRP:\${mrpVal} | Sale:\${saleVal}\`,
                imgSrc: makeQrDataUrl(payload)
            };
        });
    }

    function openPrintWindow(cards) {
        const win = window.open("", "_blank", "width=900,height=700");
        if (!win) {
            showBcMsg("Popup blocked! Browser mein popup allow karein.", true);
            return;
        }

        const itemsHtml = cards.map((c) => \`
            <div class="qr-item">
                \${c.imgSrc ? \`<img src="\${esc(c.imgSrc)}" alt="QR">\` : ""}
                <div class="qr-label">\${esc(c.codeVal)}</div>
            </div>
        \`).join("");

        win.document.open();
        win.document.write(\`<!DOCTYPE html>
<html>
<head>
    <title>Print QR Codes</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 16px; color: #111827; }
        .qr-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
        .qr-item { border: 1px dashed #64748b; border-radius: 8px; padding: 12px; text-align: center; page-break-inside: avoid; }
        .qr-item img { width: 120px; height: 120px; display: block; margin: 0 auto 8px; }
        .qr-label { font-size: 12px; font-weight: 600; word-break: break-all; }
        @media print {
            body { margin: 8mm; }
            .qr-grid { grid-template-columns: repeat(3, 1fr); gap: 10px; }
        }
    </style>
</head>
<body>
    <div class="qr-grid">\${itemsHtml}</div>
    <script>
        window.onload = function () {
            setTimeout(function () {
                window.print();
            }, 250);
        };
    <\\/script>
</body>
</html>\`);
        win.document.close();
    }

    form.addEventListener("submit", (e) => handleSaveOrGenerate(e, false));
    if (saveBtn) {
        saveBtn.addEventListener("click", (e) => handleSaveOrGenerate(e, true));
    }
    if (printBtn) {
        printBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const cards = collectQrCardsForPrint();
            if (!cards.length) {
                showBcMsg("Print karne ke liye koi QR code nahi mila.", true);
                return;
            }
            openPrintWindow(cards);
        });
    }

    await loadDropdowns();
})();`;

        window.CmartApi.applyStyles("cmart-barcode-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { mount };
})();*/
