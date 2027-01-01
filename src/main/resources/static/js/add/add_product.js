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
    const tableEl = document.getElementById("qrUpdateTable");
    const tbody = document.getElementById("qrUpdateTableBody");
    const pagerEl = document.getElementById("qrBatchPager");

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
        fetchJsonSafe,
        extractServerErrorMessage,
        extractQrItems,
        normalizeItemsFromLastPayload,
        mapBatchProductsToItems,
        openQrPrintWindow,
        notifyAlert,
        myalert,
        attachTableSortAndPagination,
        showConfirmSavePopup,
        showWaitingCircle,
        hideWaitingCircle,
        showSavedSuccessPopup
    } = window.CmartCommon || window;

    const SUCCESS_TEXT = "Saved product - Save Successfully!!";
    let batchesCache = [];
    let qrBatchTableCtrl = null;
    let lastSavedBatchId = "";
    let isUpdatingBatch = false;

    function isUpdateModeActive() {
        return Boolean(modeUpdateBtn?.classList.contains("active"));
    }

    function resetAddFormAfterSave() {
        addForm?.reset();
        [
            productNameEl, invoiceNoEl, qtyEl, purchaseEl, profitEl,
            discMrpEl, discBatchEl, purchaseDateEl, mfgDateEl, expDateEl
        ].forEach((el) => {
            if (el) el.value = "";
        });
        if (qtyEl) qtyEl.value = "1";
        recalcAdd();
        removeOverlay("cmartGeneratedQrPanel");
        if (msgEl) {
            msgEl.style.display = "none";
            msgEl.textContent = "";
        }
    }

    function getFallbackPriceMeta() {
        return {
            productName: productNameEl?.value.trim() || "",
            mrp: mrpLabelEl?.textContent || "0.00",
            saleAmount: saleLabelEl?.textContent || "0.00"
        };
    }

    async function fetchBatchQrItems(batchId, fallbackName, fallbackMrp, fallbackSale) {
        const targetId = String(batchId || lastSavedBatchId || "").trim();
        if (!targetId) return [];

        try {
            const { res, data } = await fetchJsonSafe(`/api/batches/${encodeURIComponent(targetId)}/products`);
            if (res.ok) {
                const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
                const mapped = mapBatchProductsToItems(list, targetId, fallbackName, fallbackMrp, fallbackSale);
                if (mapped.length) return mapped;
            }
        } catch (err) {
            console.error("Failed to fetch batch products:", err);
        }

        try {
            const { res, data } = await fetchJsonSafe("/api/batches/last");
            if (res.ok) {
                const lastItems = normalizeItemsFromLastPayload(data, {
                    productName: fallbackName,
                    mrp: fallbackMrp,
                    saleAmount: fallbackSale
                });
                if (lastItems.length) return lastItems;
            }
        } catch (err) {
            console.error("Failed to fetch last batch:", err);
        }

        return [];
    }

    async function printQrImagesForBatch(batchId, prefetchedItems = null) {
        let targetBatchId = (batchId || lastSavedBatchId || "").trim();
        let items = Array.isArray(prefetchedItems) ? prefetchedItems : [];
        const meta = getFallbackPriceMeta();

        try {
            const { res, data: lastJson } = await fetchJsonSafe("/api/batches/last");
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            if (res.ok) {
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
                const lastItems = normalizeItemsFromLastPayload(lastJson, meta);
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
            await notifyAlert("No saved QR batch found to print.", "warning", "Print QR Image");
            return;
        }

        if (!items.some((it) => it.imgSrc)) {
            items = await fetchBatchQrItems(targetBatchId, meta.productName, meta.mrp, meta.saleAmount);
        }

        openQrPrintWindow(targetBatchId, items);
    }

    function renderGeneratedQrPanel(batchId, items) {
        removeOverlay("cmartGeneratedQrPanel");
        if (isUpdateModeActive()) return;

        const list = Array.isArray(items) ? items : [];
        const resolvedBatchId = String(batchId || list[0]?.batchId || lastSavedBatchId || "").trim();
        const panel = document.createElement("div");
        panel.id = "cmartGeneratedQrPanel";
        panel.className = "qr-card";
        panel.style.cssText = "margin-top:20px;max-width:920px;margin-left:auto;margin-right:auto;";

        const cardsHtml = list.length
            ? list.map((it) => `
                <div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;width:190px;text-align:center;background:#fff;break-inside:avoid;">
                    ${it.imgSrc
                        ? `<img src="${escapeHtml(it.imgSrc)}" alt="${escapeHtml(it.qrCode)}" style="width:145px;height:145px;object-fit:contain;">`
                        : `<div style="height:145px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;">No QR Image</div>`}
                    <div style="font-weight:700;font-size:13px;margin-top:6px;">${escapeHtml(it.productName)}</div>
                    <div style="font-size:11.5px;color:#334155;overflow-wrap:anywhere;">QR: ${escapeHtml(it.qrCode)}</div>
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
            if (list.some((it) => it.imgSrc) && resolvedBatchId) {
                openQrPrintWindow(resolvedBatchId, list);
                return;
            }
            await printQrImagesForBatch(resolvedBatchId, list);
        });

        if (!list.some((it) => it.imgSrc) && resolvedBatchId) {
            const meta = getFallbackPriceMeta();
            fetchBatchQrItems(resolvedBatchId, meta.productName, meta.mrp, meta.saleAmount)
                .then((fetched) => {
                    if (!isUpdateModeActive() && fetched.some((it) => it.imgSrc)) {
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

        notifyAlert(errors.join("\n"), "error", "Invalid Price / Discount");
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

        if (!isAdd) {
            removeOverlay("cmartGeneratedQrPanel");
            fetchBatches({ showNotice: true });
        }
    }

    async function loadLookups() {
        const fetchList = async (url) => {
            try {
                const { res, data } = await fetchJsonSafe(url);
                if (!res.ok) return [];
                return Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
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

    function normalizeBatchRow(r) {
        const activeVal = r?.isActive ?? r?.is_active;
        return {
            raw: r,
            batchId: String(r?.batchId ?? r?.batch_id ?? ""),
            productName: String(r?.productName ?? r?.product_name ?? ""),
            categoryName: String(r?.categoryName ?? r?.category_name ?? ""),
            brandName: String(r?.brandName ?? r?.brand_name ?? ""),
            supplierName: String(r?.supplierName ?? r?.supplier_name ?? ""),
            invoiceNo: String(r?.invoiceNo ?? r?.invoice_no ?? ""),
            quantityReceived: Number(r?.quantityReceived ?? r?.numberOfProduct ?? r?.number_of_product ?? r?.stock_qty ?? 0),
            purchasePrice: Number(r?.purchasePrice ?? r?.purchaseAmount ?? r?.purchase_amount ?? r?.purchase_price ?? 0),
            profitPercentage: Number(r?.profitPercentage ?? r?.profitPercent ?? r?.profit_percentage ?? r?.profit_percent ?? 0),
            mrp: Number(r?.mrp ?? 0),
            discountPercentage: Number(r?.discountPercentage ?? r?.discountPercent ?? r?.discount_percentage ?? r?.discount_percent ?? 0),
            saleAmount: Number(r?.saleAmount ?? r?.sellingPrice ?? r?.sale_amount ?? r?.selling_price ?? 0),
            discountPercentOnBatch: Number(r?.discountPercentOnBatch ?? r?.discount_percent_on_batch ?? 0),
            batchAmount: Number(r?.batchAmount ?? r?.batch_amount ?? 0),
            purchaseDate: String(r?.purchaseDate ?? r?.purchaseDateTime ?? r?.purchase_date ?? ""),
            manufacturingDate: String(r?.manufacturingDate ?? r?.manufacturingDateTime ?? r?.manufacturing_date ?? ""),
            expiryDate: String(r?.expiryDate ?? r?.expiryDateTime ?? r?.expiry_date ?? ""),
            status: String(r?.status ?? (Number(activeVal) === 0 ? "Inactive" : "Active")),
            createdBy: String(r?.createdBy ?? r?.created_by ?? ""),
            createdAt: String(r?.createdAt ?? r?.createdDatetime ?? r?.created_at ?? ""),
            updatedBy: String(r?.updatedBy ?? r?.updated_by ?? ""),
            updatedAt: String(r?.updatedAt ?? r?.updatedDatetime ?? r?.updated_at ?? "")
        };
    }

    function renderBatchRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(r.batchId)}</td>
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
            <td><button type="button" class="qr-btn-sm edit" data-batch-id="${escapeHtml(r.batchId)}" data-idx="${idx}">Edit</button></td>
        `;
        return tr;
    }

    function renderBatches(rows) {
        if (!tableEl || !tbody) return;
        const normalized = Array.isArray(rows) ? rows.map(normalizeBatchRow) : [];

        if (typeof attachTableSortAndPagination === "function") {
            if (!qrBatchTableCtrl) {
                qrBatchTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "createdAt",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="23">No QR batches found.</td></tr>`,
                    renderRow: renderBatchRow
                });
            } else {
                qrBatchTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="23">No QR batches found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, idx) => renderBatchRow(r, idx).outerHTML).join("");
    }

    async function fetchBatches({ showNotice = true } = {}) {
        try {
            const qs = new URLSearchParams();
            if (searchBatchEl?.value.trim()) qs.set("batchId", searchBatchEl.value.trim());
            if (searchProductEl?.value.trim()) qs.set("productName", searchProductEl.value.trim());
            const url = qs.toString() ? `/api/batches/search?${qs.toString()}` : "/api/batches";
            const { res, data } = await fetchJsonSafe(url);
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            if (showNotice && data && data.message && typeof myalert === "function") {
                hideWaitingCircle();
                await myalert({
                    title: data.truncated ? "Result Limit Notice" : "Notice",
                    message: data.message,
                    type: data.truncated ? "warning" : "info"
                });
            }
            batchesCache = res.ok
                ? (Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []))
                : [];
            if (batchesCache.length && !lastSavedBatchId) {
                lastSavedBatchId = batchesCache[0]?.batch_id ?? batchesCache[0]?.batchId ?? "";
            }
            renderBatches(batchesCache);
        } catch (err) {
            console.error("Failed to fetch batches:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="23">Failed to load batches.</td></tr>`;
        }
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
            await notifyAlert("Product name is required.", "warning", "Validation");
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

        showWaitingCircle("Saving product & generating QR codes...");

        try {
            const { res, data } = await fetchJsonSafe("/api/inventory-products/batch", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            hideWaitingCircle();

            if (!res.ok) {
                const errMsg = extractServerErrorMessage(data, "Failed to generate QR batch.");
                await notifyAlert(errMsg, "error", data?.title || "Validation / Server Error");
                return;
            }

            const firstRow = Array.isArray(data) ? data[0] : null;
            const batchId = String(
                firstRow?.batchId ?? firstRow?.batch_id ?? data?.batchId ?? data?.batch_id ?? ""
            ).trim();
            if (batchId) lastSavedBatchId = batchId;

            let items = extractQrItems(data, productName, calc.mrp.toFixed(2), calc.saleAmount.toFixed(2));
            if (!items.some((it) => it.imgSrc) && batchId) {
                const fetched = await fetchBatchQrItems(batchId, productName, calc.mrp.toFixed(2), calc.saleAmount.toFixed(2));
                if (fetched.length) items = fetched;
            }

            const snapshotItems = items.map((it) => ({ ...it }));
            const snapshotBatchId = batchId;

            showSavedSuccessPopup(snapshotBatchId, () => {
                resetAddFormAfterSave();
                showMsg(SUCCESS_TEXT);
                renderGeneratedQrPanel(snapshotBatchId, snapshotItems);
                productNameEl?.focus();
            });
        } catch (err) {
            hideWaitingCircle();
            console.error("Save batch failed:", err);
            await notifyAlert("Network error while saving product.", "error", "Network Error");
        } finally {
            hideWaitingCircle();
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
            const { res, data } = await fetchJsonSafe(`/api/batches/${encodeURIComponent(batchId)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ is_active: isActive })
            });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }

            hideWaitingCircle();

            if (!res.ok) {
                const errMsg = extractServerErrorMessage(data, "Batch not found or not updated.");
                await notifyAlert(errMsg, "error", "Update Failed");
                return;
            }
            if (modal) modal.style.display = "none";
            await fetchBatches({ showNotice: false });
            showSavedSuccessPopup(batchId, null, {
                title: "Updated Successfully",
                message: "Batch updated successfully!"
            });
        } catch (err) {
            hideWaitingCircle();
            console.error("Failed to update batch status:", err);
            await notifyAlert("Network error while updating batch.", "error", "Update Failed");
        } finally {
            hideWaitingCircle();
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
        const batchId = String(editBtn.dataset.batchId || "").trim();
        const row = batchesCache.find((r) => String(r?.batch_id ?? r?.batchId ?? "").trim() === batchId)
            || batchesCache[Number(editBtn.dataset.idx)];
        if (row) openEditModal(row);
    });

    clearBtn?.addEventListener("click", () => {
        resetAddFormAfterSave();
    });

    printQrBtn?.addEventListener("click", () => {
        printQrImagesForBatch(lastSavedBatchId);
    });

    reloadBtn?.addEventListener("click", () => fetchBatches({ showNotice: true }));
    resetBtn?.addEventListener("click", () => {
        if (searchBatchEl) searchBatchEl.value = "";
        if (searchProductEl) searchProductEl.value = "";
        fetchBatches({ showNotice: true });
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
})();