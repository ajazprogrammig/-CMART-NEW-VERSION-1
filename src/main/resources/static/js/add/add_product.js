(() => {
    const modeAddBtn = document.getElementById("qrModeAddBtn");
    const modeUpdateBtn = document.getElementById("qrModeUpdateBtn");
    const addCard = document.getElementById("qrAddCard");
    const updateSection = document.getElementById("qrUpdateSection");

    const addForm = document.getElementById("qrAddForm");
    const productNameEl = document.getElementById("qrProductName");
    const invoiceNoEl = document.getElementById("qrInvoiceNo");
    const categorySel = document.getElementById("qrCategorySelect");
    const brandSel = document.getElementById("qrBrandSelect");
    const supplierSel = document.getElementById("qrSupplierSelect");
    const qtyEl = document.getElementById("qrQtyInput");
    const purchaseEl = document.getElementById("qrPurchaseAmount");
    const profitEl = document.getElementById("qrProfitPercent");
    const discMrpEl = document.getElementById("qrDiscountMrp");
    const discBatchEl = document.getElementById("qrDiscountBatch");
    const mrpLabelEl = document.getElementById("qrMrpLabel");
    const saleLabelEl = document.getElementById("qrSaleAmountLabel");
    const batchAmtLabelEl = document.getElementById("qrBatchAmountLabel");
    const purchaseDateEl = document.getElementById("qrPurchaseDate");
    const mfgDateEl = document.getElementById("qrMfgDate");
    const expDateEl = document.getElementById("qrExpDate");
    const clearBtn = document.getElementById("qrClearBtn");
    const printQrBtn = document.getElementById("qrPrintBtn");
    const msgEl = document.getElementById("qrMsg");

    const searchBatchEl = document.getElementById("qrSearchBatch");
    const searchProductEl = document.getElementById("qrSearchProduct");
    const reloadBtn = document.getElementById("qrReloadBtn");
    const resetBtn = document.getElementById("qrResetBtn");
    const tbody = document.getElementById("qrUpdateTableBody");

    const modal = document.getElementById("qrEditModal");
    const editForm = document.getElementById("qrEditForm");
    let saveEditBtn = document.getElementById("mQrSaveBtn");
    const closeModalBtn = document.getElementById("qrCloseModalBtn");
    const cancelModalBtn = document.getElementById("mQrCancelBtn");

    const {
        escapeHtml,
        removeOverlay,
        setFieldValue,
        setFieldText,
        toDatetimeLocal,
        resolveQrSrc,
        showConfirmSavePopup,
        showWaitingCircle,
        hideWaitingCircle,
        showSavedSuccessPopup,
        showBarcodeValidationPopup
    } = window.CmartCommon || window;

    const MIN_WAIT_MS = 10000;
    const SUCCESS_TEXT = "Saved product - Save Successfully!!";
    let batchesCache = [];
    let lastSavedBatchId = "";
    let isUpdatingBatch = false;

    function extractQrItems(data, fallbackName, fallbackMrp, fallbackSale) {
        const rawList =
            (Array.isArray(data?.products) && data.products) ||
            (Array.isArray(data?.items) && data.items) ||
            (Array.isArray(data?.qrCodes) && data.qrCodes) ||
            (Array.isArray(data?.data) && data.data) ||
            [];

        return rawList.map((item, i) => ({
            index: i + 1,
            qrCode: item.qrCode ?? item.qr_code ?? item.code ?? `QR-${i + 1}`,
            productName: item.productName ?? item.product_name ?? fallbackName,
            mrp: item.mrp ?? fallbackMrp,
            saleAmount: item.saleAmount ?? item.sale_amount ?? fallbackSale,
            imgSrc: resolveQrSrc(item)
        }));
    }

    function normalizeItemsFromLastPayload(lastJson) {
        const candidates = [];
        if (Array.isArray(lastJson?.products)) candidates.push(...lastJson.products);
        if (Array.isArray(lastJson?.items)) candidates.push(...lastJson.items);
        if (Array.isArray(lastJson?.data)) candidates.push(...lastJson.data);
        if (lastJson?.data && typeof lastJson.data === "object" && !Array.isArray(lastJson.data)) {
            candidates.push(lastJson.data);
        }
        if (lastJson && typeof lastJson === "object" && !Array.isArray(lastJson)) {
            candidates.push(lastJson);
        }

        return candidates
            .map((p, i) => {
                const imgSrc = resolveQrSrc(p);
                const batchId = p?.batch_id ?? p?.batchId ?? lastJson?.batch_id ?? lastJson?.batchId ?? "";
                const qrCode = p?.qr_code ?? p?.qrCode ?? p?.code ?? "";
                const productName = p?.product_name ?? p?.productName ?? productNameEl?.value.trim() ?? "";
                const mrp = p?.mrp ?? mrpLabelEl?.textContent ?? "0.00";
                const saleAmount = p?.sale_amount ?? p?.saleAmount ?? saleLabelEl?.textContent ?? "0.00";
                return {
                    index: i + 1,
                    batchId,
                    qrCode: qrCode || (imgSrc ? `QR-${i + 1}` : ""),
                    productName,
                    mrp,
                    saleAmount,
                    imgSrc
                };
            })
            .filter((it) => it.imgSrc || it.qrCode);
    }

    function mapBatchProductsToItems(list, batchId, fallbackName, fallbackMrp, fallbackSale) {
        return (Array.isArray(list) ? list : []).map((p, i) => ({
            index: i + 1,
            batchId: p.batchId ?? p.batch_id ?? batchId,
            qrCode: p.qrCode ?? p.qr_code ?? `QR-${i + 1}`,
            productName: p.productName ?? p.product_name ?? fallbackName ?? "",
            mrp: p.mrp ?? fallbackMrp ?? "0.00",
            saleAmount: p.saleAmount ?? p.sale_amount ?? fallbackSale ?? "0.00",
            imgSrc: resolveQrSrc(p)
        }));
    }

    async function fetchBatchQrItems(batchId, fallbackName, fallbackMrp, fallbackSale) {
        const targetId = String(batchId || lastSavedBatchId || "").trim();
        if (!targetId) return [];

        try {
            const res = await fetch(`/api/batches/${encodeURIComponent(targetId)}/products`, {
                credentials: "same-origin"
            });
            if (res.ok) {
                const json = await res.json().catch(() => []);
                const list = Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);
                const mapped = mapBatchProductsToItems(list, targetId, fallbackName, fallbackMrp, fallbackSale);
                if (mapped.length) return mapped;
            }
        } catch (err) {
            console.error("Failed to fetch batch products:", err);
        }

        try {
            const lastRes = await fetch("/api/batches/last", { credentials: "same-origin" });
            if (lastRes.ok) {
                const lastJson = await lastRes.json().catch(() => ({}));
                const lastItems = normalizeItemsFromLastPayload(lastJson);
                if (lastItems.length) return lastItems;
            }
        } catch (err) {
            console.error("Failed to fetch last batch:", err);
        }

        return [];
    }

    function buildStickerCardsHtml(items, batchId) {
        if (!items.length) {
            return `<div class="no-img">No QR images found for batch ${escapeHtml(batchId)}.</div>`;
        }
        return items.map((it) => `
            <div class="qr-sticker">
                ${it.imgSrc
                    ? `<img src="${escapeHtml(it.imgSrc)}" alt="${escapeHtml(it.qrCode)}">`
                    : `<div class="no-img">No QR Image</div>`}
                <div class="p-name">${escapeHtml(it.productName)}</div>
                <div class="p-code">${escapeHtml(it.qrCode)}</div>
                <div class="p-price">MRP: ₹${escapeHtml(it.mrp)} | Sale: ₹${escapeHtml(it.saleAmount)}</div>
            </div>`).join("");
    }

    function openQrPrintWindow(batchId, items) {
        const cardsHtml = buildStickerCardsHtml(items, batchId);
        const win = window.open("", "_blank", "width=960,height=720");
        if (!win) {
            showBarcodeValidationPopup("Popup Blocked", "Please allow popups in your browser to print QR images.");
            return;
        }
        win.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Print QR - ${escapeHtml(batchId)}</title>
                <style>
                    @page { size: A4 portrait; margin: 10mm; }
                    body { font-family: Arial, sans-serif; margin: 0; background: #fff; color: #0f172a; }
                    .sheet-head { font-size: 13px; font-weight: 700; margin-bottom: 10px; }
                    .sheet-grid { display: flex; flex-wrap: wrap; gap: 8px; }
                    .qr-sticker {
                        width: 46mm;
                        border: 1px dashed #94a3b8;
                        border-radius: 6px;
                        padding: 6px;
                        text-align: center;
                        page-break-inside: avoid;
                        break-inside: avoid;
                    }
                    .qr-sticker img { width: 34mm; height: 34mm; object-fit: contain; display: block; margin: 0 auto 4px; }
                    .p-name { font-size: 11px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                    .p-code { font-size: 9.5px; color: #334155; }
                    .p-price { font-size: 10px; font-weight: 600; margin-top: 2px; }
                    .no-img { font-size: 12px; color: #475569; padding: 16px; }
                </style>
            </head>
            <body>
                <div class="sheet-head">Batch: ${escapeHtml(batchId)}</div>
                <div class="sheet-grid">${cardsHtml}</div>
                <script>window.onload = () => { window.print(); };<\/script>
            </body>
            </html>
        `);
        win.document.close();
    }

    async function printQrImagesForBatch(batchId, prefetchedItems = null) {
        let targetBatchId = (batchId || lastSavedBatchId || "").trim();
        let items = Array.isArray(prefetchedItems) ? prefetchedItems : [];

        try {
            const lastRes = await fetch("/api/batches/last", { credentials: "same-origin" });
            if (lastRes.status === 401 || lastRes.redirected) {
                window.location.href = "/";
                return;
            }
            if (lastRes.ok) {
                const lastJson = await lastRes.json().catch(() => ({}));
                const row = Array.isArray(lastJson)
                    ? lastJson[0]
                    : (lastJson?.data && typeof lastJson.data === "object" && !Array.isArray(lastJson.data)
                        ? lastJson.data
                        : lastJson);

                const lastBatchId = String(
                    row?.batch_id ?? row?.batchId ?? lastJson?.batch_id ?? lastJson?.batchId ?? ""
                ).trim();

                if (lastBatchId) {
                    targetBatchId = lastBatchId;
                    lastSavedBatchId = lastBatchId;
                }
                const lastItems = normalizeItemsFromLastPayload(lastJson);
                if (lastItems.some((it) => it.imgSrc)) {
                    items = lastItems;
                }
            }
        } catch (err) {
            console.error("Failed to call /api/batches/last:", err);
        }

        if (!targetBatchId && batchesCache.length) {
            targetBatchId = String(batchesCache[0]?.batch_id ?? batchesCache[0]?.batchId ?? "").trim();
        }

        if (!targetBatchId) {
            showBarcodeValidationPopup("Print QR Image", "No saved QR batch found to print.");
            return;
        }

        if (!items.some((it) => it.imgSrc)) {
            items = await fetchBatchQrItems(
                targetBatchId,
                productNameEl?.value.trim(),
                mrpLabelEl?.textContent,
                saleLabelEl?.textContent
            );
        }

        openQrPrintWindow(targetBatchId, items);
    }

    function renderGeneratedQrPanel(batchId, items) {
        removeOverlay("cmartGeneratedQrPanel");

        const resolvedBatchId = String(batchId || lastSavedBatchId || "").trim();
        const panel = document.createElement("div");
        panel.id = "cmartGeneratedQrPanel";
        panel.className = "qr-card";
        panel.style.cssText = "margin-top:20px;max-width:920px;margin-left:auto;margin-right:auto;";

        const cardsHtml = items.length
            ? items.map((it) => `
                <div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;width:190px;text-align:center;background:#fff;break-inside:avoid;">
                    ${it.imgSrc
                        ? `<img src="${escapeHtml(it.imgSrc)}" alt="${escapeHtml(it.qrCode)}" style="width:145px;height:145px;object-fit:contain;">`
                        : `<div style="height:145px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;">No QR Image</div>`}
                    <div style="font-weight:700;font-size:13px;margin-top:6px;">${escapeHtml(it.productName)}</div>
                    <div style="font-size:11.5px;color:#334155;">QR: ${escapeHtml(it.qrCode)}</div>
                    <div style="font-size:11.5px;color:#0f172a;">MRP: ₹${escapeHtml(it.mrp)} | Sale: ₹${escapeHtml(it.saleAmount)}</div>
                </div>`).join("")
            : `<div style="color:#475569;font-size:13.5px;">Loading QR images for <strong>${escapeHtml(resolvedBatchId || "Batch")}</strong>...</div>`;

        panel.innerHTML = `
            <div class="qr-header" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <div>
                    <h3 style="margin:0;font-size:18px;">Generated QR Codes — ${escapeHtml(resolvedBatchId || "Batch")}</h3>
                    <div style="font-size:12.5px;color:#15803d;font-weight:600;margin-top:2px;">${escapeHtml(SUCCESS_TEXT)}</div>
                </div>
                <button type="button" id="cmartPrintGeneratedQrBtn" class="btn-blue">Print QR Codes</button>
            </div>
            <div id="cmartQrGrid" style="display:flex;flex-wrap:wrap;gap:14px;">${cardsHtml}</div>
        `;

        addCard?.insertAdjacentElement("afterend", panel);

        panel.querySelector("#cmartPrintGeneratedQrBtn")?.addEventListener("click", async () => {
            if (Array.isArray(items) && items.some((it) => it.imgSrc) && resolvedBatchId) {
                openQrPrintWindow(resolvedBatchId, items);
                return;
            }
            await printQrImagesForBatch(resolvedBatchId, items);
        });

        if (!items.some((it) => it.imgSrc) && resolvedBatchId) {
            fetchBatchQrItems(resolvedBatchId, productNameEl?.value.trim(), mrpLabelEl?.textContent, saleLabelEl?.textContent)
                .then((fetched) => {
                    if (fetched.some((it) => it.imgSrc)) {
                        renderGeneratedQrPanel(resolvedBatchId, fetched);
                    }
                });
        }
    }

    function validatePriceDiscount(v) {
        const errors = [];
        if (v.discountPercent < 0 || v.discountPercent > 100 || v.discountPercentOnBatch < 0 || v.discountPercentOnBatch > 100) {
            errors.push("* Discount(%) must be between 0% and 100%.");
        }
        if (!(v.purchaseAmount > 0) || !(v.mrp > 0)) {
            errors.push("* Purchase Amount and MRP must be greater than 0.");
        }
        if (!(v.purchaseAmount < v.mrp && v.purchaseAmount < v.saleAmount && v.purchaseAmount < v.batchAmount)) {
            errors.push("* Purchase Amount must be less than MRP, Sale Amount, and Batch Amount.");
        }
        if (!(v.mrp > v.purchaseAmount && v.mrp > v.saleAmount && v.mrp > v.batchAmount)) {
            errors.push("* MRP must be greater than Purchase Amount, Sale Amount, and Batch Amount.");
        }
        if (!(v.saleAmount > v.purchaseAmount && v.saleAmount > v.batchAmount && v.saleAmount < v.mrp)) {
            errors.push("* Sale Amount must be greater than Purchase/Batch Amount and less than MRP.");
        }
        if (!(v.batchAmount > v.purchaseAmount && v.batchAmount < v.mrp && v.batchAmount < v.saleAmount)) {
            errors.push("* Batch Amount must be greater than Purchase Amount and less than MRP/Sale Amount.");
        }
        if (!errors.length) return true;

        showBarcodeValidationPopup("Invalid Price / Discount", errors.join("\n"));
        return false;
    }

    function recalcAdd() {
        const purchaseAmount = parseFloat(purchaseEl?.value || "0") || 0;
        const profitPct = parseFloat(profitEl?.value || "0") || 0;
        const discountPercent = parseFloat(discMrpEl?.value || "0") || 0;
        const discountPercentOnBatch = parseFloat(discBatchEl?.value || "0") || 0;

        const mrp = purchaseAmount * (1 + profitPct / 100);
        const saleAmount = mrp - (mrp * (discountPercent / 100));
        const batchAmount = mrp - (mrp * (discountPercentOnBatch / 100));

        if (mrpLabelEl) mrpLabelEl.textContent = mrp.toFixed(2);
        if (saleLabelEl) saleLabelEl.textContent = saleAmount.toFixed(2);
        if (batchAmtLabelEl) batchAmtLabelEl.textContent = batchAmount.toFixed(2);

        return { purchaseAmount, profitPct, mrp, discountPercent, saleAmount, discountPercentOnBatch, batchAmount };
    }

    function recalcEdit() {
        const purchaseAmount = parseFloat(document.getElementById("mPurchaseAmount")?.value || "0") || 0;
        const profitPercent = parseFloat(document.getElementById("mProfitPercent")?.value || "0") || 0;
        const discountPercent = parseFloat(document.getElementById("mDiscMrp")?.value || "0") || 0;
        const discountPercentOnBatch = parseFloat(document.getElementById("mDiscBatch")?.value || "0") || 0;

        const mrp = purchaseAmount * (1 + profitPercent / 100);
        const saleAmount = mrp - (mrp * (discountPercent / 100));
        const batchAmount = mrp - (mrp * (discountPercentOnBatch / 100));

        setFieldText("mMrpLabel", mrp.toFixed(2));
        setFieldText("mSaleAmountLabel", saleAmount.toFixed(2));
        setFieldText("mBatchAmountLabel", batchAmount.toFixed(2));

        setFieldValue("mMrp", mrp.toFixed(2));
        setFieldValue("mSaleAmount", saleAmount.toFixed(2));
        setFieldValue("mBatchAmount", batchAmount.toFixed(2));

        return {
            purchaseAmount,
            profitPercent,
            mrp,
            discountPercent,
            saleAmount,
            discountPercentOnBatch,
            batchAmount
        };
    }

    [purchaseEl, profitEl, discMrpEl, discBatchEl].forEach((el) => {
        el?.addEventListener("input", recalcAdd);
        el?.addEventListener("change", recalcAdd);
    });

    ["mPurchaseAmount", "mProfitPercent", "mDiscMrp", "mDiscBatch"].forEach((id) => {
        const el = document.getElementById(id);
        el?.addEventListener("input", recalcEdit);
        el?.addEventListener("change", recalcEdit);
    });

    function showMsg(text, isError = false) {
        if (!msgEl) return;
        msgEl.style.display = "block";
        msgEl.classList.toggle("err", !!isError);
        msgEl.textContent = text;
    }

    function setMode(mode) {
        const isAdd = mode === "add";
        modeAddBtn?.classList.toggle("active", isAdd);
        modeUpdateBtn?.classList.toggle("active", !isAdd);
        modeAddBtn?.setAttribute("aria-pressed", String(isAdd));
        modeUpdateBtn?.setAttribute("aria-pressed", String(!isAdd));
        if (addCard) addCard.style.display = isAdd ? "block" : "none";
        if (updateSection) updateSection.style.display = isAdd ? "none" : "block";
        if (modal) modal.style.display = "none";
        if (!isAdd) fetchBatches();
    }

    async function loadLookups() {
        const fetchList = async (url) => {
            try {
                const res = await fetch(url, { credentials: "same-origin" });
                if (!res.ok) return [];
                const json = await res.json().catch(() => []);
                return Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);
            } catch (_) {
                return [];
            }
        };
        const [cats, brands, sups] = await Promise.all([
            fetchList("/api/categories"),
            fetchList("/api/brands"),
            fetchList("/api/suppliers")
        ]);
        if (categorySel) {
            categorySel.innerHTML = cats.map((c) => {
                const name = c.categoryName ?? c.category_name ?? "";
                const code = c.categoryCode ?? c.category_code ?? "";
                return `<option value="${escapeHtml(name)}" data-code="${escapeHtml(code)}">${escapeHtml(name)}</option>`;
            }).join("");
        }
        if (brandSel) {
            brandSel.innerHTML = brands.map((b) => {
                const name = b.brandName ?? b.brand_name ?? "";
                const code = b.brandCode ?? b.brand_code ?? "";
                return `<option value="${escapeHtml(name)}" data-code="${escapeHtml(code)}">${escapeHtml(name)}</option>`;
            }).join("");
        }
        if (supplierSel) {
            supplierSel.innerHTML = sups.map((s) => {
                const name = s.supplierName ?? s.supplier_name ?? s.nam ?? "";
                return `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`;
            }).join("");
        }
    }

    async function fetchBatches() {
        try {
            const qs = new URLSearchParams();
            if (searchBatchEl?.value.trim()) qs.set("batchId", searchBatchEl.value.trim());
            if (searchProductEl?.value.trim()) qs.set("productName", searchProductEl.value.trim());
            const url = qs.toString() ? `/api/batches/search?${qs.toString()}` : "/api/batches";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json().catch(() => []) : [];
            batchesCache = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            if (batchesCache.length && !lastSavedBatchId) {
                lastSavedBatchId = batchesCache[0]?.batch_id ?? batchesCache[0]?.batchId ?? "";
            }
            renderBatches(batchesCache);
        } catch (err) {
            console.error("Failed to fetch batches:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="23">Failed to load batches.</td></tr>`;
        }
    }

    function renderBatches(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="23">No QR batches found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, idx) => {
            const batchId = r.batch_id ?? r.batchId ?? "";
            const product = r.product_name ?? r.productName ?? "";
            const category = r.category_name ?? r.categoryName ?? "";
            const brand = r.brand_name ?? r.brandName ?? "";
            const supplier = r.supplier_name ?? r.supplierName ?? "";
            const invoice = r.invoice_no ?? r.invoiceNo ?? "";
            const qty = r.number_of_product ?? r.numberOfProduct ?? r.stock_qty ?? 0;
            const purchase = r.purchase_amount ?? r.purchaseAmount ?? r.purchase_price ?? 0;
            const profit = r.profit_percentage ?? r.profitPercent ?? 0;
            const mrp = r.mrp ?? 0;
            const discMrp = r.discount_percentage ?? r.discountPercent ?? 0;
            const sale = r.sale_amount ?? r.saleAmount ?? r.selling_price ?? 0;
            const discBatch = r.discount_percent_on_batch ?? r.discountPercentOnBatch ?? 0;
            const batchAmt = r.batch_amount ?? r.batchAmount ?? 0;
            const purDate = r.purchase_date ?? r.purchaseDateTime ?? "";
            const mfgDate = r.manufacturing_date ?? r.manufacturingDateTime ?? "";
            const expDate = r.expiry_date ?? r.expiryDateTime ?? "";
            const status = r.status ?? "";
            const createdBy = r.created_by ?? r.createdBy ?? "";
            const createdAt = r.created_at ?? r.createdAt ?? "";
            const updatedBy = r.updated_by ?? r.updatedBy ?? "";
            const updatedAt = r.updated_at ?? r.updatedAt ?? "";

            return `
            <tr>
                <td>${escapeHtml(batchId)}</td>
                <td>${escapeHtml(product)}</td>
                <td>${escapeHtml(category)}</td>
                <td>${escapeHtml(brand)}</td>
                <td>${escapeHtml(supplier)}</td>
                <td>${escapeHtml(invoice)}</td>
                <td>${escapeHtml(qty)}</td>
                <td>${escapeHtml(purchase)}</td>
                <td>${escapeHtml(profit)}</td>
                <td>${escapeHtml(mrp)}</td>
                <td>${escapeHtml(discMrp)}</td>
                <td>${escapeHtml(sale)}</td>
                <td>${escapeHtml(discBatch)}</td>
                <td>${escapeHtml(batchAmt)}</td>
                <td>${escapeHtml(purDate)}</td>
                <td>${escapeHtml(mfgDate)}</td>
                <td>${escapeHtml(expDate)}</td>
                <td>${escapeHtml(status)}</td>
                <td>${escapeHtml(createdBy)}</td>
                <td>${escapeHtml(createdAt)}</td>
                <td>${escapeHtml(updatedBy)}</td>
                <td>${escapeHtml(updatedAt)}</td>
                <td><button type="button" class="qr-btn-sm edit" data-idx="${idx}">Edit</button></td>
            </tr>`;
        }).join("");
    }

    function setEditModalFieldsDisabled() {
        const fields = editForm?.querySelectorAll("input, select, textarea");
        if (!fields) return;
        fields.forEach((el) => {
            el.disabled = el.id !== "mIsActive";
        });
    }

    function openEditModal(row) {
        if (!row) return;
        const batchId = String(row.batch_id ?? row.batchId ?? "").trim();
        setFieldValue("mBatchId", batchId);
        if (editForm) editForm.dataset.batchId = batchId;

        setFieldValue("mProductName", row.product_name ?? row.productName ?? "");
        setFieldValue("mCategory", row.category_name ?? row.categoryName ?? "");
        setFieldValue("mBrand", row.brand_name ?? row.brandName ?? "");
        setFieldValue("mSupplierName", row.supplier_name ?? row.supplierName ?? "");
        setFieldValue("mInvoiceNo", row.invoice_no ?? row.invoiceNo ?? "");
        setFieldValue("mQty", row.number_of_product ?? row.numberOfProduct ?? row.stock_qty ?? 1);
        setFieldValue("mPurchaseAmount", row.purchase_amount ?? row.purchaseAmount ?? row.purchase_price ?? 0);
        setFieldValue("mProfitPercent", row.profit_percentage ?? row.profitPercent ?? 0);
        setFieldValue("mDiscMrp", row.discount_percentage ?? row.discountPercent ?? 0);
        setFieldValue("mDiscBatch", row.discount_percent_on_batch ?? row.discountPercentOnBatch ?? 0);
        setFieldValue("mPurchaseDate", toDatetimeLocal(row.purchase_date ?? row.purchaseDateTime));
        setFieldValue("mMfgDate", toDatetimeLocal(row.manufacturing_date ?? row.manufacturingDateTime));
        setFieldValue("mExpDate", toDatetimeLocal(row.expiry_date ?? row.expiryDateTime));

        const activeCheckbox = document.getElementById("mIsActive");
        if (activeCheckbox) {
            const rawStatus = String(row.status ?? row.batch_status ?? row.batchStatus ?? "").toLowerCase();
            const rawActive = row.is_active ?? row.isActive;
            const isActive = rawActive !== undefined
                ? Number(rawActive) === 1
                : (rawStatus === "active" || rawStatus === "");
            activeCheckbox.checked = isActive;
        }

        recalcEdit();
        setEditModalFieldsDisabled();
        if (modal) modal.style.display = "flex";
    }

    addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (window.AddValidation && !window.AddValidation.guardSave()) {
            return;
        }

        const productName = productNameEl?.value.trim() || "";
        if (!productName) {
            showMsg("Product name is required.", true);
            return;
        }
        const calc = recalcAdd();
        if (!validatePriceDiscount(calc)) return;

        const confirmed = await showConfirmSavePopup();
        if (!confirmed) return;

        const catOpt = categorySel?.selectedOptions?.[0];
        const brOpt = brandSel?.selectedOptions?.[0];
        const qty = Number(qtyEl?.value || 1);

        const payload = {
            productName,
            invoiceNo: invoiceNoEl?.value.trim() || "",
            categoryName: categorySel?.value || "",
            categoryCode: catOpt?.dataset?.code || "",
            brandName: brandSel?.value || "",
            brandCode: brOpt?.dataset?.code || "",
            supplierName: supplierSel?.value || "",
            purchaseDateTime: purchaseDateEl?.value || "",
            manufacturingDateTime: mfgDateEl?.value || "",
            expiryDateTime: expDateEl?.value || "",
            stockQty: qty,
            numberOfProduct: qty,
            purchaseAmount: calc.purchaseAmount,
            profitPercentage: calc.profitPct,
            mrp: calc.mrp,
            discountPercentage: calc.discountPercent,
            saleAmount: calc.saleAmount,
            discountPercentOnBatch: calc.discountPercentOnBatch,
            batchAmount: calc.batchAmount
        };

        const startedAt = Date.now();
        showWaitingCircle("Saving product & generating QR codes...");

        try {
            const res = await fetch("/api/inventory-products/batch", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(payload)
            });
            const data = await res.json().catch(() => ({}));

            const elapsed = Date.now() - startedAt;
            if (elapsed < MIN_WAIT_MS) {
                await new Promise((r) => setTimeout(r, MIN_WAIT_MS - elapsed));
            }
            hideWaitingCircle();

            if (!res.ok) {
                if (Array.isArray(data.errors) && data.errors.length) {
                    showBarcodeValidationPopup(data.message || "Invalid Price / Discount", data.errors.join("\n"));
                } else {
                    showMsg(data.message || "Failed to generate QR batch.", true);
                }
                return;
            }

            const batchId = String(data.batchId || data.batch_id || "").trim();
            if (batchId) lastSavedBatchId = batchId;

            let items = extractQrItems(data, productName, calc.mrp.toFixed(2), calc.saleAmount.toFixed(2));
            if (!items.some((it) => it.imgSrc) && batchId) {
                const fetched = await fetchBatchQrItems(batchId, productName, calc.mrp.toFixed(2), calc.saleAmount.toFixed(2));
                if (fetched.length) items = fetched;
            }

            showSavedSuccessPopup(batchId, () => {
                showMsg(SUCCESS_TEXT);
                renderGeneratedQrPanel(batchId, items);
            });
        } catch (err) {
            hideWaitingCircle();
            console.error("Save batch failed:", err);
            showMsg("Network error while saving product.", true);
        }
    });

    async function submitBatchStatusUpdate(e) {
        if (e) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
        if (isUpdatingBatch) return;

        const batchId = String(
            editForm?.dataset?.batchId || document.getElementById("mBatchId")?.value || ""
        ).trim();
        if (!batchId) return;

        const confirmed = await showConfirmSavePopup({
            title: "Confirm Update",
            message: `Do you want to update batch ${batchId}?`,
            okText: "Update"
        });
        if (!confirmed) return;

        const activeCheckbox = document.getElementById("mIsActive");
        const isActive = activeCheckbox && activeCheckbox.checked ? 1 : 0;

        isUpdatingBatch = true;
        if (saveEditBtn) saveEditBtn.disabled = true;
        showWaitingCircle("Updating batch status...");

        try {
            const res = await fetch(`/api/batches/${encodeURIComponent(batchId)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ is_active: isActive })
            });
            if (res.status === 401 || res.redirected) {
                hideWaitingCircle();
                window.location.href = "/";
                return;
            }
            const data = await res.json().catch(() => ({}));
            hideWaitingCircle();

            if (!res.ok) {
                showBarcodeValidationPopup("Update Failed", data.message || "Batch not found or not updated.");
                return;
            }
            if (modal) modal.style.display = "none";
            await fetchBatches();
            showSavedSuccessPopup(batchId, null, {
                title: "Updated Successfully",
                message: "Batch updated successfully!"
            });
        } catch (err) {
            hideWaitingCircle();
            console.error("Failed to update batch status:", err);
            showBarcodeValidationPopup("Update Failed", "Network error while updating batch.");
        } finally {
            isUpdatingBatch = false;
            if (saveEditBtn) saveEditBtn.disabled = false;
        }
    }

    function bindCleanUpdateButton() {
        if (!saveEditBtn) return;
        const cleanBtn = saveEditBtn.cloneNode(true);
        cleanBtn.type = "button";
        saveEditBtn.replaceWith(cleanBtn);
        saveEditBtn = cleanBtn;
        saveEditBtn.addEventListener("click", submitBatchStatusUpdate, true);
    }

    editForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
    }, true);
    bindCleanUpdateButton();

    tbody?.addEventListener("click", (e) => {
        const editBtn = e.target.closest(".qr-btn-sm.edit");
        if (!editBtn) return;
        const row = batchesCache[Number(editBtn.dataset.idx)];
        if (row) openEditModal(row);
    });

    clearBtn?.addEventListener("click", () => {
        addForm?.reset();
        recalcAdd();
        removeOverlay("cmartGeneratedQrPanel");
        if (msgEl) msgEl.style.display = "none";
    });

    printQrBtn?.addEventListener("click", () => {
        printQrImagesForBatch(lastSavedBatchId);
    });

    reloadBtn?.addEventListener("click", fetchBatches);
    resetBtn?.addEventListener("click", () => {
        if (searchBatchEl) searchBatchEl.value = "";
        if (searchProductEl) searchProductEl.value = "";
        fetchBatches();
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    recalcAdd();
    loadLookups();
    fetchBatches();
})();
