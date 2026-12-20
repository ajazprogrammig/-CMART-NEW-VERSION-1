document.addEventListener("DOMContentLoaded", async () => {
    const loggedUserText = document.getElementById("loggedUserText");
    const logoutBtn = document.getElementById("logoutBtn");
    const welcomeDefaultCard = document.getElementById("welcomeDefaultCard");
    const dynamicSectionWrap = document.getElementById("dynamicSectionWrap");
    const dynamicViewPort = document.getElementById("dynamicViewPort");
    const brandHomeLink = document.getElementById("brandHomeLink");
    const topHomeLink = document.getElementById("topHomeLink");

    const currentPath = (window.location.pathname || "").toLowerCase();
    const isStandalonePage = [
            "/suppliers/add",
            "/suppliers/report",
            "/brand/add",
            "/brand/report",
            "/category/add",
            "/category/report",
            "/username/add",
            "/username/report",
            "/product/add",
            "/product/report",
            "/location/add",
            "/location/report"
    ].includes(currentPath);

    let currentUserTypeId = null;
    let allowedScreenLowerSet = null;

    const PAGE_KEY_ALIASES = {
        getproduct: "saleproduct",
        saleproduct: "saleproduct",
        qrcode: "barcode",
        createqrcode: "barcode",
        barcode: "barcode",
        billing: "saleproduct",
        scanproduct: "saleproduct",
        supplier: "supplier",
        supplier2: "supplier2",
        supplierreport: "supplier2",
        username: "username",
        username2: "username2",
        usernamereport: "username2"
    };

    const DIRECT_PAGE_REDIRECTS = {
        supplier: "/suppliers/add",
        supplier2: "/suppliers/report",
        supplierreport: "/suppliers/report",
        brand: "/brand/add",
        brand2: "/brand/report",
        brandreport: "/brand/report",
        category: "/category/add",
        category2: "/category/report",
        categoryreport: "/category/report",
        username: "/username/add",
        username2: "/username/report",
        usernamereport: "/username/report",
        barcode: "/product/add",
        qrcode: "/product/add",
        barcode2: "/product/report",
        location: "/location/add",
        location2: "/location/report",
        locationreport: "/location/report"
    };

    function normalizePageKey(key) {
        const lower = String(key || "").trim().toLowerCase();
        return PAGE_KEY_ALIASES[lower] || lower;
    }

    function loadScriptOnce(src) {
        return new Promise((resolve, reject) => {
            const existing = document.querySelector(`script[src="${src}"]`);
            if (existing) {
                if (existing.dataset.loaded === "true") return resolve();
                existing.addEventListener("load", () => resolve(), { once: true });
                existing.addEventListener("error", reject, { once: true });
                return;
            }
            const s = document.createElement("script");
            s.src = src;
            s.onload = () => {
                s.dataset.loaded = "true";
                resolve();
            };
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    async function fetchSessionSafe() {
        try {
            if (window.CmartApi && typeof window.CmartApi.checkSession === "function") {
                const s = await window.CmartApi.checkSession();
                if (s && typeof s === "object") return s;
            }
        } catch (err) {
            console.warn("checkSession() threw:", err);
        }

        try {
            const res = await fetch("/api/auth/session", {
                method: "GET",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            });
            if (!res.ok) {
                console.warn("/api/auth/session status:", res.status);
                return null;
            }
            return await res.json();
        } catch (err) {
            console.warn("Direct /api/auth/session fetch failed:", err);
            return null;
        }
    }

//    await loadScriptOnce("/js/cmart-api.js");

    if (!isStandalonePage) {
        await loadScriptOnce("/js/renderreporttable.js");
//        await loadScriptOnce("/js/report/report-product-details.js");
        await Promise.all([
//            loadScriptOnce("/js/cmart-barcode.js"),
//            loadScriptOnce("/js/cmart-supplier.js"),
//            loadScriptOnce("/js/cmart-crud.js"),
//            loadScriptOnce("/js/cmart-billing.js"),
//            loadScriptOnce("/js/cmart-report.js"),
            loadScriptOnce("/js/cmart-screen-access.js")
        ]);
    }

    const sessionData = await fetchSessionSafe();
    console.log("SESSION_DATA =>", sessionData);
    if (sessionData && loggedUserText && (sessionData.username || sessionData.email || sessionData.user)) {
        loggedUserText.textContent = sessionData.username || sessionData.email || sessionData.user;
    }
    if (sessionData && sessionData.userTypeId !== undefined && sessionData.userTypeId !== null) {
        currentUserTypeId = Number(sessionData.userTypeId);
    }
    if (Array.isArray(sessionData?.allowedScreens)) {
        allowedScreenLowerSet = new Set(
            sessionData.allowedScreens.map((s) => normalizePageKey(s)).filter(Boolean)
        );
    }

    function canAccessPage(pageKey) {
        if (!pageKey || pageKey.trim().toLowerCase() === "home") return true;
        const normKey = normalizePageKey(pageKey);

        if (normKey === "addscreen") {
            return currentUserTypeId === 3;
        }

        if (allowedScreenLowerSet && allowedScreenLowerSet.size > 0) {
            return allowedScreenLowerSet.has(normKey);
        }

        if (currentUserTypeId === 2) {
            return ["saleproduct", "saledetails"].includes(normKey);
        }

        if (normKey === "saleproduct") {
            return false;
        }

        return currentUserTypeId === 1 || currentUserTypeId === 3;
    }

    function applyMenuPermissions() {
        document.querySelectorAll("[data-page]").forEach((el) => {
            const pageKey = (el.dataset.page || "").trim();
            if (!pageKey || pageKey.toLowerCase() === "home") return;
            if (canAccessPage(pageKey)) {
                el.style.removeProperty("display");
            } else {
                el.style.setProperty("display", "none", "important");
            }
        });
    }

    const reportMenu = document.querySelector('[data-page="Supplier2"]')?.closest(".cmart-dropdown-menu, .dropdown-menu, ul, div");
//    if (reportMenu && !reportMenu.dataset.cmartPopulated) {
//        reportMenu.dataset.cmartPopulated = "true";
//        const extraReports = [
////            { page: "SaleDetails", label: "Sale Details" },
////            { page: "ProfitLoss", label: "Profit & Loss" },
////            { page: "StockReport", label: "Stock Report" },
////            { page: "ProductDetails", label: "Product Details" },
////            { page: "BatchDetails", label: "Batch Details" }
//        ];
//        extraReports.forEach((item) => {
//            if (!reportMenu.querySelector(`[data-page="${item.page}"]`)) {
//                const a = document.createElement("a");
//                a.href = "/welcome.html#" + item.page;
//                a.className = reportMenu.querySelector("a")?.className || "cmart-menu-item";
//                a.dataset.page = item.page;
//                a.textContent = item.label;
//                reportMenu.prepend(a);
//            }
//        });
//    }

    const addMenuAnchor = document.querySelector(
        '[data-page="Supplier"], [data-page="Location"], [data-page="Category"], [data-page="Brand"], [data-page="Username"]'
    );
    const addMenu = addMenuAnchor?.closest(".cmart-dropdown-menu, .dropdown-menu, ul, div");
    if (addMenu && !addMenu.querySelector('[data-page="AddScreen"]')) {
        const addScreenLink = document.createElement("a");
        addScreenLink.href = "/welcome.html#AddScreen";
        addScreenLink.className = addMenuAnchor.className || addMenu.querySelector("a")?.className || "cmart-menu-item";
        addScreenLink.dataset.page = "AddScreen";
        addScreenLink.textContent = "add screen";
        addMenu.appendChild(addScreenLink);
    }

    applyMenuPermissions();

    function setActiveNav(pageKey) {
        document.querySelectorAll(".cmart-right-nav a, .cmart-right-nav button").forEach((el) => {
            el.classList.remove("active");
        });
        if (!pageKey || pageKey === "Home") {
            if (topHomeLink) topHomeLink.classList.add("active");
            return;
        }
        const activeLink = document.querySelector(`.cmart-right-nav [data-page="${pageKey}"]`);
        if (activeLink) activeLink.classList.add("active");
    }

    function showHomeView() {
        if (isStandalonePage) {
            window.location.href = "/welcome.html";
            return;
        }
        if (dynamicSectionWrap) dynamicSectionWrap.style.display = "none";
        if (dynamicViewPort) dynamicViewPort.innerHTML = "";
        if (welcomeDefaultCard) welcomeDefaultCard.style.display = "block";
        setActiveNav("Home");
        if (window.location.hash) {
            history.replaceState(null, "", window.location.pathname + window.location.search);
        }
    }

    if (brandHomeLink) brandHomeLink.addEventListener("click", (e) => { e.preventDefault(); showHomeView(); });
    if (topHomeLink) topHomeLink.addEventListener("click", (e) => { e.preventDefault(); showHomeView(); });
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            if (window.CmartApi && typeof window.CmartApi.logout === "function") {
                window.CmartApi.logout();
                return;
            }
            await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
            window.location.href = "/";
        });
    }

    function showBarcodeValidationPopup(title, message) {
        const existing = document.getElementById("cmartValidationModal");
        if (existing) existing.remove();

        const backdrop = document.createElement("div");
        backdrop.id = "cmartValidationModal";
        backdrop.style.position = "fixed";
        backdrop.style.inset = "0";
        backdrop.style.background = "rgba(0, 0, 0, 0.45)";
        backdrop.style.display = "flex";
        backdrop.style.alignItems = "center";
        backdrop.style.justifyContent = "center";
        backdrop.style.zIndex = "99999";
        backdrop.style.padding = "16px";

        const box = document.createElement("div");
        box.style.background = "#ffffff";
        box.style.color = "#111827";
        box.style.maxWidth = "540px";
        box.style.width = "100%";
        box.style.borderRadius = "8px";
        box.style.padding = "20px";
        box.style.boxShadow = "0 12px 30px rgba(0, 0, 0, 0.25)";

        const heading = document.createElement("h3");
        heading.textContent = title;
        heading.style.margin = "0 0 12px 0";
        heading.style.fontSize = "18px";
        heading.style.fontWeight = "700";
        heading.style.color = "#b91c1c";

        const body = document.createElement("pre");
        body.textContent = message;
        body.style.margin = "0 0 18px 0";
        body.style.whiteSpace = "pre-wrap";
        body.style.fontFamily = "inherit";
        body.style.fontSize = "13.5px";
        body.style.lineHeight = "1.55";

        const okBtn = document.createElement("button");
        okBtn.type = "button";
        okBtn.textContent = "OK";
        okBtn.style.background = "#2563eb";
        okBtn.style.color = "#ffffff";
        okBtn.style.border = "none";
        okBtn.style.borderRadius = "6px";
        okBtn.style.padding = "8px 20px";
        okBtn.style.fontWeight = "600";
        okBtn.style.cursor = "pointer";
        okBtn.style.float = "right";

        okBtn.addEventListener("click", () => backdrop.remove());
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) backdrop.remove();
        });

        box.appendChild(heading);
        box.appendChild(body);
        box.appendChild(okBtn);
        backdrop.appendChild(box);
        document.body.appendChild(backdrop);
    }

    function bindGenerateSaveValidation(root, getVals) {
        const generateBtn = Array.from(root.querySelectorAll("button, input[type='button'], input[type='submit'], a"))
            .find((el) => {
                const t = (el.textContent || el.value || "").replace(/\s+/g, " ").trim().toLowerCase();
                return t.includes("generate") && t.includes("save");
            });

        if (!generateBtn || generateBtn.dataset.cmartValidationBound === "true") return;
        generateBtn.dataset.cmartValidationBound = "true";

        generateBtn.addEventListener("click", (e) => {
            const v = getVals();
            const errors = [];

            if (v.discountPercent < 0 || v.discountPercent > 100 || v.discountPercentOnBatch < 0 || v.discountPercentOnBatch > 100) {
                errors.push("* Discount(%) 0% se 100% ke beech hona chahiye.");
            }
            if (!(v.purchaseAmount > 0) || !(v.mrp > 0)) {
                errors.push("* Purchase Amount aur MRP 0 se zyada hone chahiye.");
            }
            if (!(v.purchaseAmount < v.mrp && v.purchaseAmount < v.saleAmount && v.purchaseAmount < v.batchAmount)) {
                errors.push("* Purchase Amount hamesha MRP, Sale Amount aur Batch Amount se kam hona chahiye.");
            }
            if (!(v.mrp > v.purchaseAmount && v.mrp > v.saleAmount && v.mrp > v.batchAmount)) {
                errors.push("* MRP hamesha Purchase Amount, Sale Amount aur Batch Amount se zyada hona chahiye.");
            }
            if (!(v.saleAmount > v.purchaseAmount && v.saleAmount > v.batchAmount && v.saleAmount < v.mrp)) {
                errors.push("* Sale Amount Purchase Amount aur Batch Amount se zyada, aur MRP se kam hona chahiye.");
            }
            if (!(v.batchAmount > v.purchaseAmount && v.batchAmount < v.mrp && v.batchAmount < v.saleAmount)) {
                errors.push("* Batch Amount Purchase Amount se zyada, aur MRP aur Sale Amount se kam hona chahiye.");
            }

            if (errors.length > 0) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();

                const overallMaxBatchDisc = (v.mrp > 0 && v.purchaseAmount > 0 && v.mrp > v.purchaseAmount)
                    ? Math.max(0, Math.floor(((1 - (v.purchaseAmount / v.mrp)) * 100) * 100 - 1) / 100)
                    : 0;
                const alwaysLessThanBatchMaxMrp = Math.max(0, Number((overallMaxBatchDisc - 0.01).toFixed(2)));

                const popupMessage =
                    errors.join("\n") +
                    "\n\nAapka Discount Input:\n" +
                    "* Discount(%) On MRP: " + v.discountPercent.toFixed(2) + "%\n" +
                    "* Discount(%) On Batch: " + v.discountPercentOnBatch.toFixed(2) + "%\n\n" +
                    "Max Kitna Discount(%) Daal Sakte Hain:\n" +
                    "* Max Discount(%) On MRP: " + alwaysLessThanBatchMaxMrp.toFixed(2) + "% tak (hamesha " + overallMaxBatchDisc.toFixed(2) + "% se kam aur Discount(%) On Batch se kam)\n" +
                    "* Max Discount(%) On Batch: " + overallMaxBatchDisc.toFixed(2) + "% tak (aur Discount(%) On MRP se zyada)\n\n" +
                    "Abhi Ki Values:\n" +
                    "Purchase: ₹" + v.purchaseAmount.toFixed(2) +
                    " | MRP: ₹" + v.mrp.toFixed(2) +
                    " | Sale: ₹" + v.saleAmount.toFixed(2) +
                    " | Batch: ₹" + v.batchAmount.toFixed(2);

                showBarcodeValidationPopup("Price / Discount Sahi Nahi Hai", popupMessage);
            }
        }, true);
    }

    function installFetchPayloadHook(getLatestCalc) {
        if (window.__cmartBarcodePayloadHooked) return;
        window.__cmartBarcodePayloadHooked = true;
        window.__cmartGetLatestBarcodeCalc = getLatestCalc;

        const origFetch = window.fetch.bind(window);
        window.fetch = async (input, init = {}) => {
            const url = typeof input === "string" ? input : (input?.url || "");
            if (init && typeof init.body === "string") {
                if (url.includes("/api/products") || url.includes("/api/inventory-products") || url.includes("/api/barcode") || url.includes("/api/qrcode")) {
                    try {
                        const parsed = JSON.parse(init.body);
                        const vals = typeof window.__cmartGetLatestBarcodeCalc === "function"
                            ? window.__cmartGetLatestBarcodeCalc()
                            : null;
                        if (vals && parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                            const mrpDisc = parsed.discountPercentage ?? parsed.discountPercent ?? vals.discountPercent;
                            const saleVal = parsed.saleAmount ?? parsed.salePrice ?? vals.saleAmount;

                            parsed.mrp = parsed.mrp ?? vals.mrp;
                            parsed.discountPercentage = mrpDisc;
                            parsed.saleAmount = saleVal;
                            parsed.discountPercentOnBatch = vals.discountPercentOnBatch;
                            parsed.batchAmount = vals.batchAmount;

                            delete parsed.discountPercent;
                            delete parsed.salePrice;
                            delete parsed.discount_percent_on_batch;
                            delete parsed.batch_amount;

                            init = { ...init, body: JSON.stringify(parsed) };
                        }
                    } catch (_) {}
                }
            }
            return origFetch(input, init);
        };
    }

    function enhanceBarcodeForm(root) {
        if (!root) return;

        const findRowAndControl = (needle) => {
            const target = needle.toLowerCase();
            for (const lbl of root.querySelectorAll("label")) {
                const txt = (lbl.textContent || "").trim().toLowerCase();
                if (txt.includes(target)) {
                    let control = null;
                    if (lbl.htmlFor) {
                        control = root.querySelector("#" + CSS.escape(lbl.htmlFor));
                    }
                    const row = lbl.closest(".form-group, .form-row, .row, .mb-3, .bc-row, .field-row")
                        || lbl.parentElement;
                    if (!control && row) {
                        control = row.querySelector("input, select, textarea, span");
                    }
                    return { row, labelEl: lbl, control };
                }
            }
            return null;
        };

        const makeCleanLabel = (row, existingControl, id) => {
            if (!row) return null;
            let span = row.querySelector("#" + CSS.escape(id));
            if (!span) {
                span = document.createElement("span");
                span.id = id;
            }
            span.textContent = existingControl && existingControl.tagName === "INPUT"
                ? (parseFloat(existingControl.value) || 0).toFixed(2)
                : ((existingControl?.textContent || "0.00").trim() || "0.00");

            span.style.display = "inline-flex";
            span.style.alignItems = "center";
            span.style.minHeight = "38px";
            span.style.padding = "6px 4px";
            span.style.fontWeight = "600";
            span.style.fontSize = "14px";
            span.style.lineHeight = "1.4";
            span.style.color = "#111827";
            span.style.background = "transparent";
            span.style.border = "none";
            span.style.boxShadow = "none";

            row.style.marginBottom = "10px";
            row.style.alignItems = "center";

            if (existingControl && existingControl !== span) {
                existingControl.replaceWith(span);
            } else if (!span.parentElement) {
                row.appendChild(span);
            }
            return span;
        };

        const purchaseInfo = findRowAndControl("purchase amount");
        const profitInfo = findRowAndControl("profit percentage");
        const mrpInfo = findRowAndControl("mrp");
        const discMrpInfo = findRowAndControl("discount(%) on mrp") || findRowAndControl("discount");
        const saleAmtInfo = findRowAndControl("sale amount");

        root.querySelectorAll('[data-cmart-batch-disc-row="true"], [data-cmart-batch-amt-row="true"]').forEach((el) => el.remove());

        const mrpLabelEl = makeCleanLabel(mrpInfo?.row, mrpInfo?.control, "bcMrpLabel");
        const saleAmtLabelEl = makeCleanLabel(saleAmtInfo?.row, saleAmtInfo?.control, "bcSaleAmountLabel");

        if (discMrpInfo?.row && saleAmtInfo?.row) {
            discMrpInfo.row.insertAdjacentElement("afterend", saleAmtInfo.row);
        }

        let discBatchInput = null;
        const afterSaleAnchor = saleAmtInfo?.row || discMrpInfo?.row;
        if (afterSaleAnchor && discMrpInfo?.control) {
            const discRow = document.createElement(afterSaleAnchor.tagName.toLowerCase());
            discRow.className = afterSaleAnchor.className || "";
            discRow.dataset.cmartBatchDiscRow = "true";
            discRow.style.marginBottom = "10px";
            discRow.style.alignItems = "center";

            const lbl = document.createElement("label");
            lbl.className = discMrpInfo.labelEl?.className || "";
            lbl.setAttribute("for", "bcDiscountPercentOnBatch");
            lbl.textContent = "Discount(%) On Batch";

            const inp = document.createElement("input");
            inp.type = "number";
            inp.step = "0.01";
            inp.id = "bcDiscountPercentOnBatch";
            inp.name = "discountPercentOnBatch";
            inp.className = discMrpInfo.control.className || "";
            inp.value = "0.00";
            inp.placeholder = "0.00";

            discRow.appendChild(lbl);
            discRow.appendChild(inp);
            afterSaleAnchor.insertAdjacentElement("afterend", discRow);
            discBatchInput = inp;
        }

        let batchAmtLabelEl = null;
        const afterBatchDiscAnchor = discBatchInput?.closest(".form-group, .form-row, .row, .mb-3, .bc-row, .field-row")
            || discBatchInput?.parentElement
            || afterSaleAnchor;
        if (afterBatchDiscAnchor) {
            const batchAmtRow = document.createElement(afterBatchDiscAnchor.tagName.toLowerCase());
            batchAmtRow.className = afterBatchDiscAnchor.className || "";
            batchAmtRow.dataset.cmartBatchAmtRow = "true";
            batchAmtRow.style.marginBottom = "10px";
            batchAmtRow.style.alignItems = "center";

            const lbl = document.createElement("label");
            lbl.className = (saleAmtInfo?.labelEl || discMrpInfo?.labelEl)?.className || "";
            lbl.textContent = "Batch Amount";

            const span = document.createElement("span");
            span.id = "bcBatchAmountLabel";
            span.textContent = "0.00";
            span.style.display = "inline-flex";
            span.style.alignItems = "center";
            span.style.minHeight = "38px";
            span.style.padding = "6px 4px";
            span.style.fontWeight = "600";
            span.style.fontSize = "14px";
            span.style.lineHeight = "1.4";
            span.style.color = "#111827";
            span.style.background = "transparent";
            span.style.border = "none";

            batchAmtRow.appendChild(lbl);
            batchAmtRow.appendChild(span);
            afterBatchDiscAnchor.insertAdjacentElement("afterend", batchAmtRow);
            batchAmtLabelEl = span;
        }

        const recalc = () => {
            const purchaseAmt = parseFloat(purchaseInfo?.control?.value || "0") || 0;
            const profitPct = parseFloat(profitInfo?.control?.value || "0") || 0;
            const discMrpPct = parseFloat(discMrpInfo?.control?.value || "0") || 0;
            const discBatchPct = parseFloat(discBatchInput?.value || "0") || 0;

            const mrp = purchaseAmt * (1 + profitPct / 100);
            const mrpDiscountAmt = mrp * (discMrpPct / 100);
            const saleAmt = mrp - mrpDiscountAmt;

            const batchDiscountAmt = mrp * (discBatchPct / 100);
            const batchAmt = mrp - batchDiscountAmt;

            if (mrpLabelEl) mrpLabelEl.textContent = mrp.toFixed(2);
            if (saleAmtLabelEl) saleAmtLabelEl.textContent = saleAmt.toFixed(2);
            if (batchAmtLabelEl) batchAmtLabelEl.textContent = batchAmt.toFixed(2);

            return {
                mrp: Number(mrp.toFixed(2)),
                discountPercent: Number(discMrpPct.toFixed(2)),
                saleAmount: Number(saleAmt.toFixed(2)),
                discountPercentOnBatch: Number(discBatchPct.toFixed(2)),
                batchAmount: Number(batchAmt.toFixed(2))
            };
        };

        [purchaseInfo?.control, profitInfo?.control, discMrpInfo?.control, discBatchInput]
            .filter(Boolean)
            .forEach((el) => {
                if (!el.dataset.cmartCalcBound) {
                    el.dataset.cmartCalcBound = "true";
                    el.addEventListener("input", recalc);
                    el.addEventListener("change", recalc);
                }
            });

        recalc();
        installFetchPayloadHook(recalc);

        const getLatestWithPurchase = () => {
            const base = recalc();
            const pAmt = parseFloat(purchaseInfo?.control?.value || "0") || 0;
            return { ...base, purchaseAmount: pAmt };
        };
        bindGenerateSaveValidation(root, getLatestWithPurchase);
    }

    async function openPage(pageKey) {
        if (!pageKey) return;

        const normKey = normalizePageKey(pageKey);
        const directUrl = DIRECT_PAGE_REDIRECTS[normKey];
        if (directUrl) {
            if (!canAccessPage(pageKey)) {
                alert("Aapko is screen (" + pageKey + ") ka access nahi hai.");
                showHomeView();
                return;
            }
            window.location.href = directUrl;
            return;
        }

        if (isStandalonePage) {
            window.location.href = "/welcome.html#" + pageKey;
            return;
        }

        if (!canAccessPage(pageKey)) {
            alert("Aapko is screen (" + pageKey + ") ka access nahi hai.");
            showHomeView();
            return;
        }

        if (pageKey === "Home") {
            showHomeView();
            return;
        }

        if (welcomeDefaultCard) welcomeDefaultCard.style.display = "none";
        if (dynamicSectionWrap) dynamicSectionWrap.style.display = "block";
        setActiveNav(pageKey);
        history.replaceState(null, "", "#" + pageKey);

        if (pageKey === "ProductDetails" && window.ReportProductDetails) {
            await window.ReportProductDetails.mount(dynamicViewPort);
        } else if (pageKey === "AddScreen" && window.CmartScreenAccessModule) {
            window.CmartScreenAccessModule.mount(dynamicViewPort);
        } else if ((pageKey === "Barcode" || pageKey === "QRCode" || pageKey === "CreateQRCode") && window.CmartBarcodeModule) {
            window.CmartBarcodeModule.mount(dynamicViewPort);
            hydrateBarcodeDropdownAttributes(dynamicViewPort);
            enhanceBarcodeForm(dynamicViewPort);
        } else if (pageKey === "Supplier" && window.CmartSupplierModule) {
            window.CmartSupplierModule.mount(dynamicViewPort);
        } else if ((pageKey === "Billing" || pageKey === "ScanProduct" || pageKey === "SaleProduct" || pageKey === "GetProduct") && window.CmartBillingModule) {
            window.CmartBillingModule.mount(dynamicViewPort);
        } else if (window.CmartReportModule && typeof window.CmartReportModule.hasPage === "function" && window.CmartReportModule.hasPage(pageKey)) {
            await window.CmartReportModule.mount(dynamicViewPort, pageKey);
        } else if (window.CmartReportModule && typeof window.CmartReportModule.mount === "function" && /report|details|profit|stock|batch|sale/i.test(pageKey)) {
            await window.CmartReportModule.mount(dynamicViewPort, pageKey);
        } else if (window.CmartCrudModule && typeof window.CmartCrudModule.hasPage === "function" && window.CmartCrudModule.hasPage(pageKey)) {
            await window.CmartCrudModule.mount(dynamicViewPort, pageKey);
        } else {
            console.warn("No module found for pageKey:", pageKey);
        }
    }

    function syncComboMenuFromAttr(btn, menuId, labelId, valueId, attrName) {
        if (!btn) return;
        const rawAttr = String(btn.getAttribute(attrName) || "").trim();
        const items = rawAttr
            ? rawAttr.split(",").map((s) => s.trim()).filter(Boolean)
            : [];

        const menu = document.getElementById(menuId);
        const labelEl = document.getElementById(labelId);
        const valEl = document.getElementById(valueId);
        if (!menu || items.length === 0) return;

        const renderFilteredOptions = (filterText = "") => {
            const q = filterText.trim().toLowerCase();
            const filtered = q ? items.filter((v) => v.toLowerCase().includes(q)) : items;
            const listContainer = menu.querySelector(".bc-combo-list, .bc-options-list");
            const searchBox = menu.querySelector("input");

            const optionsHtml = filtered.length > 0
                ? filtered.map((val) =>
                    `<div class="bc-combo-option" data-val="${val.replace(/"/g, "&quot;")}" style="padding:8px 12px;cursor:pointer;">${val}</div>`
                ).join("")
                : `<div class="bc-empty-msg" style="padding:8px 12px;color:#888;">No matching record found.</div>`;

            if (listContainer) {
                listContainer.innerHTML = optionsHtml;
            } else if (searchBox) {
                menu.querySelectorAll(".bc-combo-option, .bc-empty-msg").forEach((el) => el.remove());
                searchBox.insertAdjacentHTML("afterend", optionsHtml);
            } else {
                menu.innerHTML = optionsHtml;
            }
        };

        renderFilteredOptions("");

        const searchInput = menu.querySelector("input");
        if (searchInput && !searchInput.dataset.cmartSearchBound) {
            searchInput.dataset.cmartSearchBound = "true";
            searchInput.addEventListener("input", () => {
                renderFilteredOptions(searchInput.value);
            });
        }

        if (!btn.dataset.cmartClickBound) {
            btn.dataset.cmartClickBound = "true";
            btn.addEventListener("click", () => {
                const currentFilter = searchInput ? searchInput.value : "";
                renderFilteredOptions(currentFilter);
            });
        }

        if (!menu.dataset.cmartBound) {
            menu.dataset.cmartBound = "true";
            menu.addEventListener("click", (e) => {
                const opt = e.target.closest(".bc-combo-option");
                if (!opt) return;
                const chosen = opt.getAttribute("data-val") || "";
                btn.setAttribute("data-selected", chosen);
                btn.setAttribute(attrName, chosen);
                if (labelEl) labelEl.textContent = chosen;
                if (valEl) valEl.value = chosen;
                menu.classList.remove("open");
                btn.classList.remove("open");
            });
        }
    }

    async function populateBarcodeAttributesOnce(root) {
        if (!root) return false;
        const catBtn = root.querySelector("#bcCategoryBtn");
        const brandBtn = root.querySelector("#bcBrandBtn");
        const supBtn = root.querySelector("#bcSupplierBtn");
        if (!catBtn && !brandBtn && !supBtn) return false;

        const fetchList = async (url) => {
            try {
                const res = await fetch(url, { credentials: "same-origin" });
                if (!res.ok) return [];
                const json = await res.json();
                return Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);
            } catch (_) {
                return [];
            }
        };

        const [categories, brandsRaw, suppliers, productsRaw] = await Promise.all([
            fetchList("/api/categories"),
            fetchList("/api/brands"),
            fetchList("/api/suppliers"),
            fetchList("/api/products")
        ]);

        const catNames = Array.from(new Set(
            categories
                .map((c) => String(c.categoryName ?? c.category_name ?? c.name ?? "").trim())
                .filter((v) => v && v.toUpperCase() !== "N/A")
        ));

        let brandNames = Array.from(new Set(
            brandsRaw
                .map((b) => {
                    if (typeof b === "string") return b.trim();
                    return String(b?.brandName ?? b?.brand_name ?? b?.name ?? b?.brand ?? "").trim();
                })
                .filter((v) => v && v.toUpperCase() !== "N/A")
        ));

        if (brandNames.length === 0 && productsRaw.length > 0) {
            brandNames = Array.from(new Set(
                productsRaw
                    .map((p) => String(p.brandName ?? p.brand_name ?? p.brand ?? "").trim())
                    .filter((v) => v && v.toUpperCase() !== "N/A")
            ));
        }

        const supplierNames = Array.from(new Set(
            suppliers
                .map((s) => String(s.supplierName ?? s.supplier_name ?? s.name ?? "").trim())
                .filter((v) => v && v.toUpperCase() !== "N/A")
        ));

        if (catBtn) {
            catBtn.setAttribute("category", catNames.join(","));
            syncComboMenuFromAttr(catBtn, "bcCategoryMenu", "bcCategoryLabel", "bcCategoryValue", "category");
        }
        if (brandBtn) {
            brandBtn.setAttribute("brand", brandNames.join(","));
            syncComboMenuFromAttr(brandBtn, "bcBrandMenu", "bcBrandLabel", "bcBrandValue", "brand");
        }
        if (supBtn) {
            supBtn.setAttribute("supplier", supplierNames.join(","));
            syncComboMenuFromAttr(supBtn, "bcSupplierMenu", "bcSupplierLabel", "bcSupplierValue", "supplier");
        }

        return true;
    }

    function hydrateBarcodeDropdownAttributes(root) {
        if (!root) return;

        const tryHydrate = () => {
            if (root.querySelector("#bcCategoryBtn, #bcBrandBtn, #bcSupplierBtn")) {
                populateBarcodeAttributesOnce(root);
                return true;
            }
            return false;
        };

        if (tryHydrate()) return;

        const observer = new MutationObserver(() => {
            if (tryHydrate()) {
                observer.disconnect();
            }
        });
        observer.observe(root, { childList: true, subtree: true });

        const retryInterval = setInterval(() => {
            if (tryHydrate()) {
                clearInterval(retryInterval);
                observer.disconnect();
            }
        }, 150);

        setTimeout(() => {
            clearInterval(retryInterval);
            observer.disconnect();
        }, 10000);
    }

    document.addEventListener("click", (e) => {
        const item = e.target.closest("[data-page]");
        if (item) {
            e.preventDefault();
            openPage(item.dataset.page);
            return;
        }

        const anchor = e.target.closest("a, button");
        if (!anchor) return;
        const href = (anchor.getAttribute("href") || "").trim().toLowerCase();
        const label = (anchor.textContent || "").trim().toLowerCase();

        if (href === "/qrcode" || label === "create qr code" || label === "go to qr code generator" || label === "qr code") {
            e.preventDefault();
            openPage("Barcode");
        } else if (href === "/get-product" || href === "/sale-product" || label === "sale product" || label === "get product") {
            e.preventDefault();
            openPage("SaleProduct");
        }
    });

    if (isStandalonePage) {
        return;
    }

    const pathName = (window.location.pathname || "").toLowerCase();
    const hashKey = (window.location.hash || "").replace(/^#/, "");
    if (hashKey === "AddScreen") {
        await openPage("AddScreen");
    } else if (["Barcode", "QRCode", "CreateQRCode"].includes(hashKey) || pathName === "/qrcode") {
        await openPage("Barcode");
    } else if (hashKey === "Supplier" || pathName === "/suppliers" || pathName === "/supplier.html") {
        await openPage("Supplier");
    } else if (["Billing", "ScanProduct", "SaleProduct", "GetProduct"].includes(hashKey) || ["/get-product", "/sale-product"].includes(pathName)) {
        await openPage("SaleProduct");
    } else if (window.CmartReportModule && typeof window.CmartReportModule.hasPage === "function" && window.CmartReportModule.hasPage(hashKey)) {
        await openPage(hashKey);
    } else if (window.CmartCrudModule && typeof window.CmartCrudModule.hasPage === "function" && window.CmartCrudModule.hasPage(hashKey)) {
        await openPage(hashKey);
    } else {
        showHomeView();
    }
});
