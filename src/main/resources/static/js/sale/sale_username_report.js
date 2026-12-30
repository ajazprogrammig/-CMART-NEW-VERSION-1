(() => {
    const dateEl = document.getElementById("suDate");
    const customDateRangeEl = document.getElementById("suCustomDateRange");
    const dateFromEl = document.getElementById("suDateFrom");
    const dateToEl = document.getElementById("suDateTo");
    const statusEl = document.getElementById("suStatus");

    const searchBtn = document.getElementById("suSearchBtn");
    const resetBtn = document.getElementById("suResetBtn");
    const loadHint = document.getElementById("suLoadHint");
    const mainBody = document.getElementById("suMainBody");
    const mainTable = mainBody?.closest("table") || document.getElementById("suMainTable");
    const mainFoot = document.getElementById("suMainFoot");
    const pagerEl = document.getElementById("suPagination");

    const modal = document.getElementById("suProductModal");
    const modalTitle = document.getElementById("suModalTitle");
    const modalTable = document.getElementById("suModalTable");
    const modalBody = document.getElementById("suModalBody");
    const modalFoot = document.getElementById("suModalFoot");
    const modalPagerEl = document.getElementById("suModalPagination");
    const closeModalBtn = document.getElementById("suCloseModalBtn");
    const printBatchQrBtn = document.getElementById("suPrintBatchQrBtn");

    const singleQrModal = document.getElementById("suSingleQrModal");
    const singleQrTitle = document.getElementById("suSingleQrTitle");
    const singleQrImg = document.getElementById("suSingleQrImg");
    const singleQrMeta = document.getElementById("suSingleQrMeta");
    const printSingleQrBtn = document.getElementById("suPrintSingleQrBtn");
    const closeSingleQrBtn = document.getElementById("suCloseSingleQrBtn");

    let initRows = [];
    let dropdownIndex = null;
    let suChart = null;
    let suChartMode = "amount"; // "amount" | "percent"
    let lastSearchRows = [];
    let mainTableCtrl = null;
    let modalTableCtrl = null;
    let activeModalBatchId = "";
    let modalProductsCache = [];
    let activeSingleQrItem = null;
    const expandedBatchesByUser = new Map();

    const ddContainers = {
        username: "suUsernameDd",
        product: "suProductDd",
        supplier: "suSupplierDd",
        category: "suCategoryDd",
        brand: "suBrandDd",
        location: "suLocationDd"
    };

    const dd = {
        username: null,
        product: null,
        supplier: null,
        category: null,
        brand: null,
        location: null
    };

    const escapeHtml = (v) => String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const toNum = (v) => {
        const n = Number(String(v ?? 0).replace(/[₹,\s%]/g, ""));
        return Number.isFinite(n) ? n : 0;
    };

    const formatLocalDate = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    };

    const showCommonWaiting = (text = "Please wait...") => {
        const fn = window.CmartCommon?.showWaitingCircle || window.showWaitingCircle;
        if (typeof fn === "function") fn(text);
    };

    const hideCommonWaiting = () => {
        const fn = window.CmartCommon?.hideWaitingCircle || window.hideWaitingCircle;
        if (typeof fn === "function") fn();
    };

    function unwrapRows(payload) {
        if (Array.isArray(payload)) return payload;
        if (Array.isArray(payload?.rows)) return payload.rows;
        if (Array.isArray(payload?.data)) return payload.data;
        return [];
    }

    function syncModeButtons() {
        document.querySelectorAll(".su-mode-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === suChartMode);
        });
    }

    function ensureDatePlaceholder() {
        const firstOpt = dateEl?.options?.[0];
        if (firstOpt && firstOpt.value === "") {
            firstOpt.textContent = "Select Date";
        }
    }

    function showPopupAlert(message, type = "warning", title = "Required Filters") {
        const alertFn = window.CmartCommon?.myalert || window.myalert;
        if (typeof alertFn === "function") {
            return alertFn({ title, message, type });
        }
        window.alert(message);
        return Promise.resolve();
    }

    async function handlePayloadNotice(payload, fallbackTitle = "Notice") {
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
        const notice = typeof payload.notice === "string" ? payload.notice.trim() : "";
        if (!notice && !payload.truncated) return false;

        hideCommonWaiting();
        const message = notice
            || `Showing first ${payload.maxRows ?? ""} of ${payload.totalCount ?? ""} records. Apply filters to narrow results.`;
        const alertType = payload.alertType || "info";
        const title = payload.truncated ? "Result Limit Notice" : fallbackTitle;
        await showPopupAlert(message, alertType, title);
        return true;
    }

    function syncCustomDateVisibility() {
        const isCustom = dateEl?.value === "custom";
        if (!customDateRangeEl) return;
        customDateRangeEl.style.display = isCustom ? "flex" : "none";
        if (isCustom && dateFromEl && typeof dateFromEl.showPicker === "function") {
            dateFromEl.focus();
            try {
                dateFromEl.showPicker();
            } catch (_) {}
        }
    }

    function syncDateAndStatusState() {
        ensureDatePlaceholder();
        const hasLocation = (dd.location?.getValues?.() ?? []).length > 0;

        const applySelectState = (el, isResetDate = false) => {
            if (!el) return;
            el.disabled = !hasLocation;
            el.style.opacity = hasLocation ? "1" : "0.6";
            el.style.pointerEvents = hasLocation ? "auto" : "none";
            el.style.backgroundColor = hasLocation ? "#ffffff" : "#f8fafc";
            el.style.borderColor = "#cbd5e1";
            el.style.color = hasLocation ? "#0f172a" : "#64748b";

            if (!hasLocation) {
                el.value = "";
                if (isResetDate) {
                    if (dateFromEl) dateFromEl.value = "";
                    if (dateToEl) dateToEl.value = "";
                    syncCustomDateVisibility();
                }
            }
        };

        applySelectState(dateEl, true);
        applySelectState(statusEl, false);
    }

    function buildDropdownIndex(rows) {
        const ids = {
            username: new Map(),
            product: new Map(),
            supplier: new Map(),
            category: new Map(),
            brand: new Map(),
            location: new Map()
        };
        const users = new Set();

        for (const r of rows) {
            const uLabel = String(r.username ?? "").trim();
            if (uLabel) {
                users.add(uLabel);
                if (Number(r.userId) > 0) ids.username.set(uLabel, Number(r.userId));
            }
            const pLabel = String(r.productName ?? "").trim();
            if (pLabel && Number(r.productId) > 0) ids.product.set(pLabel, Number(r.productId));
            const sLabel = String(r.supplierName ?? "").trim();
            if (sLabel && Number(r.supplierId) > 0) ids.supplier.set(sLabel, Number(r.supplierId));
            const cLabel = String(r.categoryName ?? "").trim();
            if (cLabel && Number(r.categoryId) > 0) ids.category.set(cLabel, Number(r.categoryId));
            const bLabel = String(r.brandName ?? "").trim();
            if (bLabel && Number(r.brandId) > 0) ids.brand.set(bLabel, Number(r.brandId));
            const lLabel = String(r.locationLabel ?? "").trim();
            if (lLabel && Number(r.locationId) > 0) ids.location.set(lLabel, Number(r.locationId));
        }

        const filterRows = (predicate) => rows.filter(predicate);
        const collectLabels = (subset, key) => Array.from(
            new Set(subset.map((r) => String(r[key] ?? "").trim()).filter(Boolean))
        );

        return {
            usernames: Array.from(users),
            ids,
            getProducts: (uList) => {
                if (!uList.length) return [];
                return collectLabels(filterRows((r) => uList.includes(String(r.username ?? ""))), "productName");
            },
            getSuppliers: (uList, pList) => {
                if (!uList.length || !pList.length) return [];
                return collectLabels(filterRows((r) =>
                    uList.includes(String(r.username ?? "")) && pList.includes(String(r.productName ?? ""))
                ), "supplierName");
            },
            getCategories: (uList, pList, sList) => {
                if (!uList.length || !pList.length || !sList.length) return [];
                return collectLabels(filterRows((r) =>
                    uList.includes(String(r.username ?? ""))
                    && pList.includes(String(r.productName ?? ""))
                    && sList.includes(String(r.supplierName ?? ""))
                ), "categoryName");
            },
            getBrands: (uList, pList, sList, cList) => {
                if (!uList.length || !pList.length || !sList.length || !cList.length) return [];
                return collectLabels(filterRows((r) =>
                    uList.includes(String(r.username ?? ""))
                    && pList.includes(String(r.productName ?? ""))
                    && sList.includes(String(r.supplierName ?? ""))
                    && cList.includes(String(r.categoryName ?? ""))
                ), "brandName");
            },
            getLocations: (uList, pList, sList, cList, bList) => {
                if (!uList.length || !pList.length || !sList.length || !cList.length || !bList.length) return [];
                return collectLabels(filterRows((r) =>
                    uList.includes(String(r.username ?? ""))
                    && pList.includes(String(r.productName ?? ""))
                    && sList.includes(String(r.supplierName ?? ""))
                    && cList.includes(String(r.categoryName ?? ""))
                    && bList.includes(String(r.brandName ?? ""))
                ), "locationLabel");
            }
        };
    }

    const toOptions = (values) => values.map((v) => ({ value: v, label: v }));

    function setDropdownEnabled(key, inst, enabled, placeholder) {
        const container = document.getElementById(ddContainers[key]);
        const trigger = container?.querySelector(".cmart-dd-trigger");
        if (!trigger || !inst) return;
        trigger.disabled = !enabled;
        trigger.style.opacity = enabled ? "1" : "0.6";
        trigger.style.pointerEvents = enabled ? "auto" : "none";
        if (!enabled) {
            inst.close();
            inst.setItems([], []);
            const label = container.querySelector(".cmart-dd-selected-text");
            if (label && placeholder) label.textContent = placeholder;
        }
    }

    function disableAndClearFrom(keys) {
        const labels = {
            product: "-- Select Product --",
            supplier: "-- Select Supplier --",
            category: "-- Select Category --",
            brand: "-- Select Brand --",
            location: "-- Select Location --"
        };
        for (const k of keys) {
            setDropdownEnabled(k, dd[k], false, labels[k]);
        }
        syncDateAndStatusState();
    }

    function cascadeFromUsername() {
        const u = dd.username?.getValues() ?? [];
        if (!u.length || !dropdownIndex) {
            disableAndClearFrom(["product", "supplier", "category", "brand", "location"]);
            return;
        }
        const products = dropdownIndex.getProducts(u);
        const prev = (dd.product?.getValues() ?? []).filter((x) => products.includes(x));
        setDropdownEnabled("product", dd.product, products.length > 0, "-- Select Product --");
        dd.product.setItems(toOptions(products), prev);
        cascadeFromProduct();
    }

    function cascadeFromProduct() {
        const u = dd.username?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        if (!u.length || !p.length || !dropdownIndex) {
            disableAndClearFrom(["supplier", "category", "brand", "location"]);
            return;
        }
        const suppliers = dropdownIndex.getSuppliers(u, p);
        const prev = (dd.supplier?.getValues() ?? []).filter((x) => suppliers.includes(x));
        setDropdownEnabled("supplier", dd.supplier, suppliers.length > 0, "-- Select Supplier --");
        dd.supplier.setItems(toOptions(suppliers), prev);
        cascadeFromSupplier();
    }

    function cascadeFromSupplier() {
        const u = dd.username?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        if (!u.length || !p.length || !s.length || !dropdownIndex) {
            disableAndClearFrom(["category", "brand", "location"]);
            return;
        }
        const categories = dropdownIndex.getCategories(u, p, s);
        const prev = (dd.category?.getValues() ?? []).filter((x) => categories.includes(x));
        setDropdownEnabled("category", dd.category, categories.length > 0, "-- Select Category --");
        dd.category.setItems(toOptions(categories), prev);
        cascadeFromCategory();
    }

    function cascadeFromCategory() {
        const u = dd.username?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const c = dd.category?.getValues() ?? [];
        if (!u.length || !p.length || !s.length || !c.length || !dropdownIndex) {
            disableAndClearFrom(["brand", "location"]);
            return;
        }
        const brands = dropdownIndex.getBrands(u, p, s, c);
        const prev = (dd.brand?.getValues() ?? []).filter((x) => brands.includes(x));
        setDropdownEnabled("brand", dd.brand, brands.length > 0, "-- Select Brand --");
        dd.brand.setItems(toOptions(brands), prev);
        cascadeFromBrand();
    }

    function cascadeFromBrand() {
        const u = dd.username?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const c = dd.category?.getValues() ?? [];
        const b = dd.brand?.getValues() ?? [];
        if (!u.length || !p.length || !s.length || !c.length || !b.length || !dropdownIndex) {
            disableAndClearFrom(["location"]);
            return;
        }
        const locations = dropdownIndex.getLocations(u, p, s, c, b);
        const prev = (dd.location?.getValues() ?? []).filter((x) => locations.includes(x));
        setDropdownEnabled("location", dd.location, locations.length > 0, "-- Select Location --");
        dd.location.setItems(toOptions(locations), prev);
        syncDateAndStatusState();
    }

    function initDropdownInstances() {
        if (!window.CmartDropdown) return;
        const defs = [
            ["username", "suUsername", "-- Select Username --", "Search username...", cascadeFromUsername],
            ["product", "suProduct", "-- Select Product --", "Search product...", cascadeFromProduct],
            ["supplier", "suSupplier", "-- Select Supplier --", "Search supplier...", cascadeFromSupplier],
            ["category", "suCategory", "-- Select Category --", "Search category...", cascadeFromCategory],
            ["brand", "suBrand", "-- Select Brand --", "Search brand...", cascadeFromBrand],
            ["location", "suLocation", "-- Select Location --", "Search location...", syncDateAndStatusState]
        ];
        for (const [key, id, placeholder, searchPlaceholder, onChange] of defs) {
            dd[key] = window.CmartDropdown.create({
                containerId: ddContainers[key],
                id,
                placeholder,
                searchPlaceholder,
                multiple: true,
                onChange
            });
        }
    }

    async function loadInitialDropdowns() {
        initDropdownInstances();
        ensureDatePlaceholder();
        syncCustomDateVisibility();
        syncDateAndStatusState();
        syncModeButtons();
        showCommonWaiting("Loading dropdowns...");
        try {
            const res = await fetch("/api/sale/username/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const payload = res.ok ? await res.json() : {};
            initRows = unwrapRows(payload);
            dropdownIndex = buildDropdownIndex(initRows);

            dd.username?.setItems(toOptions(dropdownIndex.usernames), []);
            cascadeFromUsername();

            if (loadHint) {
                loadHint.textContent = `${dropdownIndex.usernames.length} users loaded`;
            }
            await handlePayloadNotice(payload, "Dropdown Notice");
        } catch (err) {
            console.error("Failed to load username sale dropdowns:", err);
            if (loadHint) loadHint.textContent = "Failed to load dropdown data.";
            hideCommonWaiting();
            await showPopupAlert("Unable to load filter options right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    function selectedIds(levelKey, values) {
        const map = dropdownIndex?.ids?.[levelKey];
        if (!map) return [];
        const out = [];
        for (const v of values || []) {
            const id = map.get(v);
            if (id != null && id > 0 && !out.includes(id)) out.push(id);
        }
        return out;
    }

    function resolveDateRange() {
        const mode = dateEl?.value || "";
        const now = new Date();
        const todayStr = formatLocalDate(now);

        if (mode === "daily") return { startDate: todayStr, endDate: todayStr };
        if (mode === "weekly") {
            const start = new Date(now);
            start.setDate(now.getDate() - 6);
            return { startDate: formatLocalDate(start), endDate: todayStr };
        }
        if (mode === "monthly") {
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            return { startDate: formatLocalDate(start), endDate: todayStr };
        }
        if (mode === "custom") {
            const from = dateFromEl?.value || "";
            const to = dateToEl?.value || from;
            return { startDate: from, endDate: to };
        }
        return { startDate: "", endDate: "" };
    }

    function buildFilterParams() {
        const qs = new URLSearchParams();
        const userIds = selectedIds("username", dd.username?.getValues());
        const productIds = selectedIds("product", dd.product?.getValues());
        const supplierIds = selectedIds("supplier", dd.supplier?.getValues());
        const categoryIds = selectedIds("category", dd.category?.getValues());
        const brandIds = selectedIds("brand", dd.brand?.getValues());
        const locationIds = selectedIds("location", dd.location?.getValues());

        if (userIds.length) qs.set("userId", userIds.join(","));
        if (productIds.length) qs.set("productId", productIds.join(","));
        if (supplierIds.length) qs.set("supplierId", supplierIds.join(","));
        if (categoryIds.length) qs.set("categoryId", categoryIds.join(","));
        if (brandIds.length) qs.set("brandId", brandIds.join(","));
        if (locationIds.length) qs.set("locationId", locationIds.join(","));

        const { startDate, endDate } = resolveDateRange();
        if (startDate) qs.set("start_date", startDate);
        if (endDate) qs.set("end_date", endDate);
        if (statusEl?.value) qs.set("status", statusEl.value);
        return qs;
    }

    function averageNumericColumn(rows, key, decimals = 2, suffix = "%") {
        const list = Array.isArray(rows) ? rows : [];
        if (!list.length) return "";
        const sum = list.reduce((acc, r) => acc + toNum(r?.[key]), 0);
        return `${(sum / list.length).toFixed(decimals)}${suffix}`;
    }

    function renderMainTableFooter(rows) {
        const renderFooterFn = window.CmartCommon?.renderTableSummaryFooter || window.renderTableSummaryFooter;
        if (typeof renderFooterFn !== "function") return;
        renderFooterFn({
            table: mainTable,
            tfoot: mainFoot,
            rows,
            columns: [
                { type: "label", text: "Total", align: "center" },
                { type: "distinct", key: "username", suffix: "" },
                { type: "sum", key: "sale", prefix: "₹", decimals: 2 },
                { type: "distinct", key: "status", suffix: "" }
            ]
        });
    }

    function buildBatchSubTableHtml(batches) {
        if (!Array.isArray(batches) || !batches.length) {
            return `<td colspan="4">No batch records found for this user.</td>`;
        }
        const bodyHtml = batches.map((b) => `
            <tr>
                <td><a href="javascript:void(0)" class="su-batch-link" data-batch-id="${escapeHtml(b.batchId)}">${escapeHtml(b.batchId)}</a></td>
                <td>${escapeHtml(b.productName)}</td>
                <td>${escapeHtml(b.supplierName)}</td>
                <td>${escapeHtml(b.invoiceNo)}</td>
                <td>${escapeHtml(b.purchaseDate)}</td>
                <td>${escapeHtml(b.manufacturingDate)}</td>
                <td>${escapeHtml(b.expiryDate)}</td>
                <td>₹${escapeHtml(b.purchasePrice ?? 0)}</td>
                <td>₹${escapeHtml(b.mrp ?? 0)}</td>
                <td>₹${escapeHtml(b.sellingPrice ?? 0)}</td>
                <td>${escapeHtml(b.quantityReceived ?? 0)}</td>
                <td>${escapeHtml(b.quantityAvailable ?? 0)}</td>
                <td>${escapeHtml(b.soldQty ?? 0)}</td>
                <td>₹${escapeHtml(b.soldAmount ?? 0)}</td>
                <td>${escapeHtml(b.batchStatus)}</td>
            </tr>`).join("");

        const tempFoot = document.createElement("tfoot");
        const renderFooterFn = window.CmartCommon?.renderTableSummaryFooter || window.renderTableSummaryFooter;
        if (typeof renderFooterFn === "function") {
            renderFooterFn({
                tfoot: tempFoot,
                rows: batches,
                columns: [
                    { type: "distinct", key: "batchId", suffix: "" },
                    { type: "distinct", key: "productName", suffix: "" },
                    { type: "distinct", key: "supplierName", suffix: "" },
                    { type: "distinct", key: "invoiceNo", suffix: "" },
                    { type: "label", text: "" },
                    { type: "label", text: "" },
                    { type: "label", text: "" },
                    { type: "sum", key: "purchasePrice", prefix: "₹", decimals: 2 },
                    { type: "sum", key: "mrp", prefix: "₹", decimals: 2 },
                    { type: "sum", key: "sellingPrice", prefix: "₹", decimals: 2 },
                    { type: "sum", key: "quantityReceived", decimals: 0 },
                    { type: "sum", key: "quantityAvailable", decimals: 0 },
                    { type: "sum", key: "soldQty", decimals: 0 },
                    { type: "sum", key: "soldAmount", prefix: "₹", decimals: 2 },
                    { type: "distinct", key: "batchStatus", suffix: "" }
                ]
            });
        }

        return `
            <td colspan="4">
                <table class="su-sub-table">
                    <thead>
                    <tr>
                        <th>Batch ID</th><th>Product</th><th>Supplier</th><th>Invoice No</th><th>Purchase Date</th>
                        <th>Mfg Date</th><th>Expiry Date</th><th>Purchase Price</th><th>MRP</th>
                        <th>Selling Price</th><th>Qty Received</th><th>Qty Available</th><th>Sold Qty</th>
                        <th>Sold Amount</th><th>Status</th>
                    </tr>
                    </thead>
                    <tbody>${bodyHtml}</tbody>
                    <tfoot style="background:#f1f5f9;font-weight:700;">${tempFoot.innerHTML}</tfoot>
                </table>
            </td>`;
    }

    function renderMainTable(rows) {
        const list = Array.isArray(rows) ? rows : [];
        renderMainTableFooter(list);
        if (!mainTable || !mainBody) return;

        if (typeof window.attachTableSortAndPagination === "function") {
            const renderRow = (r) => {
                const uid = String(r.userId ?? "");
                const active = String(r.status).toLowerCase() === "active";
                const isExpanded = expandedBatchesByUser.has(uid);

                const frag = document.createDocumentFragment();
                const tr = document.createElement("tr");
                tr.dataset.userId = uid;
                tr.innerHTML = `
                    <td style="text-align:center;">
                        <button type="button" class="su-expand-btn ${isExpanded ? "open" : ""}" data-user-id="${escapeHtml(uid)}" title="Show batches">${isExpanded ? "v" : "&gt;"}</button>
                    </td>
                    <td>${escapeHtml(r.username)}</td>
                    <td>
                        <a href="javascript:void(0)" class="su-sale-link"
                           data-user-id="${escapeHtml(uid)}"
                           data-username="${escapeHtml(r.username)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="su-badge ${active ? "su-badge-active" : "su-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                `;
                frag.appendChild(tr);

                if (isExpanded) {
                    const subRow = document.createElement("tr");
                    subRow.className = "su-sub-row";
                    subRow.innerHTML = buildBatchSubTableHtml(expandedBatchesByUser.get(uid));
                    frag.appendChild(subRow);
                }
                return frag;
            };

            if (!mainTableCtrl) {
                mainTableCtrl = window.attachTableSortAndPagination({
                    table: mainTable,
                    tbody: mainBody,
                    pagerEl,
                    rows: list,
                    renderRow,
                    emptyHtml: `<tr><td colspan="4" class="su-empty">No username sale records found.</td></tr>`,
                    pageSize: 20,
                    defaultSortKey: "sale",
                    defaultSortDir: "desc"
                });
            } else {
                mainTableCtrl.setRows(list);
            }
            return;
        }

        if (!list.length) {
            mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">No username sale records found.</td></tr>`;
        }
    }

    function renderModalTableFooter(rows) {
        const renderFooterFn = window.CmartCommon?.renderTableSummaryFooter || window.renderTableSummaryFooter;
        if (typeof renderFooterFn !== "function") return;
        renderFooterFn({
            table: modalTable,
            tfoot: modalFoot,
            rows,
            columns: [
                { type: "label", text: "Total", align: "center" },
                { type: "label", text: "" },
                { type: "distinct", key: "qrCode", suffix: "" },
                { type: "distinct", key: "productName", suffix: "" },
                { type: "distinct", key: "categoryName", suffix: "" },
                { type: "distinct", key: "brandName", suffix: "" },
                { type: "sum", key: "purchaseAmount", prefix: "₹", decimals: 2 },
                { type: "custom", render: (list) => averageNumericColumn(list, "profitPercent", 2, "%") },
                { type: "sum", key: "mrp", prefix: "₹", decimals: 2 },
                { type: "custom", render: (list) => averageNumericColumn(list, "discountPercent", 2, "%") },
                { type: "sum", key: "saleAmount", prefix: "₹", decimals: 2 },
                { type: "custom", render: (list) => averageNumericColumn(list, "discountPercentOnBatch", 2, "%") },
                { type: "sum", key: "batchAmount", prefix: "₹", decimals: 2 },
                { type: "distinct", key: "status", suffix: "" }
            ]
        });
    }

    function renderModalProductsTable(products) {
        const list = Array.isArray(products) ? products : [];
        modalProductsCache = list;
        renderModalTableFooter(list);
        if (!modalTable || !modalBody) return;

        if (typeof window.attachTableSortAndPagination === "function") {
            const renderRow = (p, idx) => {
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td>${idx + 1}</td>
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="su-qr-thumb" data-idx="${idx}" style="cursor:pointer;" title="Click to preview & print QR" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
                    <td>${escapeHtml(p.qrCode)}</td>
                    <td>${escapeHtml(p.productName)}</td>
                    <td>${escapeHtml(p.categoryName)}</td>
                    <td>${escapeHtml(p.brandName)}</td>
                    <td>₹${escapeHtml(p.purchaseAmount ?? 0)}</td>
                    <td>${escapeHtml(p.profitPercent ?? 0)}%</td>
                    <td>₹${escapeHtml(p.mrp ?? 0)}</td>
                    <td>${escapeHtml(p.discountPercent ?? 0)}%</td>
                    <td>₹${escapeHtml(p.saleAmount ?? 0)}</td>
                    <td>${escapeHtml(p.discountPercentOnBatch ?? 0)}%</td>
                    <td>₹${escapeHtml(p.batchAmount ?? 0)}</td>
                    <td>${escapeHtml(p.status)}</td>
                `;
                return tr;
            };

            if (!modalTableCtrl) {
                modalTableCtrl = window.attachTableSortAndPagination({
                    table: modalTable,
                    tbody: modalBody,
                    pagerEl: modalPagerEl,
                    rows: list,
                    renderRow,
                    emptyHtml: `<tr><td colspan="14" class="su-empty">No products found for this batch.</td></tr>`,
                    pageSize: 15,
                    defaultSortKey: "qrCode",
                    defaultSortDir: "asc"
                });
            } else {
                modalTableCtrl.setRows(list);
            }
            return;
        }

        if (!list.length) {
            modalBody.innerHTML = `<tr><td colspan="14" class="su-empty">No products found for this batch.</td></tr>`;
        }
    }

    function openSingleQrPreview(item) {
        if (!item || !singleQrModal) return;
        activeSingleQrItem = item;
        if (singleQrTitle) singleQrTitle.textContent = `QR Preview — ${item.qrCode || ""}`;
        if (singleQrImg) {
            singleQrImg.src = item.qrImageBase64 || "";
            singleQrImg.style.display = item.qrImageBase64 ? "block" : "none";
        }
        if (singleQrMeta) {
            singleQrMeta.innerHTML = `
                <div><strong>Product:</strong> ${escapeHtml(item.productName || "-")}</div>
                <div><strong>Batch:</strong> ${escapeHtml(item.batchId || activeModalBatchId || "-")}</div>
                <div><strong>QR Code:</strong> ${escapeHtml(item.qrCode || "-")}</div>
                <div><strong>MRP:</strong> ₹${escapeHtml(item.mrp ?? 0)} | <strong>Sale:</strong> ₹${escapeHtml(item.saleAmount ?? 0)}</div>
            `;
        }
        singleQrModal.style.display = "flex";
    }

    function printBatchQrSheet() {
        if (!modalProductsCache.length) {
            showPopupAlert("No QR images available to print for this batch.", "info", "Print QR");
            return;
        }
        const mapFn = window.CmartCommon?.mapBatchProductsToItems || window.mapBatchProductsToItems;
        const printFn = window.CmartCommon?.openQrPrintWindow || window.openQrPrintWindow;
        const items = typeof mapFn === "function" ? mapFn(modalProductsCache, activeModalBatchId) : modalProductsCache;
        if (typeof printFn === "function") printFn(activeModalBatchId, items);
    }

    function printSingleQrSheet() {
        if (!activeSingleQrItem) return;
        const printFn = window.CmartCommon?.openQrPrintWindow || window.openQrPrintWindow;
        const item = {
            index: 1,
            batchId: activeSingleQrItem.batchId || activeModalBatchId,
            qrCode: activeSingleQrItem.qrCode || "QR-1",
            productName: activeSingleQrItem.productName || "",
            mrp: activeSingleQrItem.mrp ?? 0,
            saleAmount: activeSingleQrItem.saleAmount ?? 0,
            imgSrc: activeSingleQrItem.qrImageBase64 || ""
        };
        if (typeof printFn === "function") printFn(item.qrCode, [item]);
    }

    function renderUsernameGraph(rows) {
        const card = document.getElementById("suChartCard");
        const canvas = document.getElementById("suSaleChart");
        const subtitle = document.getElementById("suChartSubtitle");
        if (!card || !canvas) return;

        const list = Array.isArray(rows) ? rows : [];
        lastSearchRows = list;

        if (!list.length) {
            card.style.display = "none";
            if (suChart) { suChart.destroy(); suChart = null; }
            return;
        }
        card.style.display = "block";

        const normalized = list.map((r) => ({
            username: String(r.username ?? "-"),
            sale: toNum(r.sale),
            purchase: toNum(r.purchaseAmount ?? r.purchase_amount),
            profitLoss: toNum(r.profitLoss ?? r.profit_loss),
            profitPct: toNum(r.profitPercent),
            discMrp: toNum(r.discountPercent),
            discBatch: toNum(r.discountPercentOnBatch)
        }));

        const totalSale = normalized.reduce((s, x) => s + x.sale, 0);
        const totalPurchase = normalized.reduce((s, x) => s + x.purchase, 0);
        const totalPL = normalized.reduce((s, x) => s + x.profitLoss, 0);

        document.getElementById("suKpiSale").textContent = `₹${totalSale.toFixed(2)}`;
        document.getElementById("suKpiPurchase").textContent = `₹${totalPurchase.toFixed(2)}`;
        const plEl = document.getElementById("suKpiPL");
        plEl.textContent = `${totalPL < 0 ? "-" : ""}₹${Math.abs(totalPL).toFixed(2)}`;
        plEl.className = `su-kpi-value ${totalPL < 0 ? "su-kpi-loss" : "su-kpi-profit"}`;
        document.getElementById("suKpiUsers").textContent = String(normalized.length);

        const plotRows = [...normalized].sort((a, b) => b.sale - a.sale).slice(0, 12);
        const isMarginMode = suChartMode === "percent";
        if (subtitle) {
            subtitle.textContent = isMarginMode
                ? `${normalized.length} MPOS user(s) — showing Profit & Discount (%) for top ${plotRows.length}`
                : `${normalized.length} MPOS user(s) — showing Sale & Profit/Loss for top ${plotRows.length}`;
        }

        canvas.style.minWidth = `${Math.max(680, plotRows.length * 110)}px`;
        if (typeof Chart === "undefined") return;

        const amountDatasets = [
            { label: "Sale Amt (₹)", data: plotRows.map((x) => x.sale), backgroundColor: "#2563eb", yAxisID: "yAmt" },
            { label: "Profit / Loss (₹)", data: plotRows.map((x) => x.profitLoss), backgroundColor: plotRows.map((x) => (x.profitLoss >= 0 ? "#16a34a" : "#dc2626")), yAxisID: "yAmt" }
        ];
        const marginDatasets = [
            { label: "Profit (%)", data: plotRows.map((x) => x.profitPct), backgroundColor: "#f59e0b", yAxisID: "yPct" },
            { label: "Discount (%) On MRP", data: plotRows.map((x) => x.discMrp), backgroundColor: "#ec4899", yAxisID: "yPct" },
            { label: "Discount (%) On Batch", data: plotRows.map((x) => x.discBatch), backgroundColor: "#fb7185", yAxisID: "yPct" }
        ];

        if (suChart) suChart.destroy();
        suChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.username), datasets: isMarginMode ? marginDatasets : amountDatasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: { title: { display: true, text: "Username (MPOS)" } },
                    yAmt: { display: !isMarginMode, position: "left", beginAtZero: true },
                    yPct: { display: isMarginMode, position: "right", beginAtZero: true, suggestedMax: 100, grid: { drawOnChartArea: isMarginMode } }
                }
            }
        });
    }

    async function searchSales() {
        expandedBatchesByUser.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">Loading...</td></tr>`;
        showCommonWaiting("Searching username sale records...");
        try {
            const qs = buildFilterParams();
            const url = qs.toString() ? `/api/sale/username/search?${qs.toString()}` : "/api/sale/username/search";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            const payload = res.ok ? await res.json() : {};
            const safeRows = unwrapRows(payload);
            renderMainTable(safeRows);
            renderUsernameGraph(safeRows);
            await handlePayloadNotice(payload, "Search Notice");
        } catch (err) {
            console.error("Username sale search failed:", err);
            renderMainTableFooter([]);
            mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">Failed to load sale data.</td></tr>`;
            renderUsernameGraph([]);
            hideCommonWaiting();
            await showPopupAlert("Unable to load username sale report right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    async function toggleBatchSubTable(btn) {
        const userId = btn.dataset.userId;
        const parentRow = btn.closest("tr");
        if (!userId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("su-sub-row")) {
            existingSub.remove();
            expandedBatchesByUser.delete(userId);
            btn.classList.remove("open");
            btn.textContent = ">";
            return;
        }

        btn.classList.add("open");
        btn.textContent = "v";
        const subRow = document.createElement("tr");
        subRow.className = "su-sub-row";
        subRow.innerHTML = `<td colspan="4">Loading batch details...</td>`;
        parentRow.insertAdjacentElement("afterend", subRow);

        showCommonWaiting("Loading batch details...");
        try {
            const qs = buildFilterParams();
            qs.delete("userId");
            const url = `/api/sale/username/${encodeURIComponent(userId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`;
            const res = await fetch(url, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : {};
            const batches = unwrapRows(payload);
            if (!batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this user.</td>`;
                await handlePayloadNotice(payload, "Batch Notice");
                return;
            }
            expandedBatchesByUser.set(userId, batches);
            subRow.innerHTML = buildBatchSubTableHtml(batches);
            await handlePayloadNotice(payload, "Result Limit Notice");
        } catch (err) {
            console.error("Batch sub-table load failed:", err);
            subRow.innerHTML = `<td colspan="4">Failed to load batch details.</td>`;
            hideCommonWaiting();
            await showPopupAlert("Unable to load batch details right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    async function openBatchProductPopup(batchId) {
        if (!batchId) return;
        activeModalBatchId = batchId;
        modalProductsCache = [];
        modalTitle.textContent = `Product Details — ${batchId}`;
        renderModalTableFooter([]);
        if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
        modalBody.innerHTML = `<tr><td colspan="14" class="su-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        showCommonWaiting("Loading product details...");
        try {
            const res = await fetch(`/api/sale/batch/${encodeURIComponent(batchId)}/products`, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : [];
            const products = unwrapRows(payload);
            renderModalProductsTable(products);
            await handlePayloadNotice(payload, "Product Notice");
        } catch (err) {
            console.error("Failed to load popup products:", err);
            renderModalTableFooter([]);
            if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
            modalBody.innerHTML = `<tr><td colspan="14" class="su-empty">Failed to load product details.</td></tr>`;
            hideCommonWaiting();
            await showPopupAlert("Unable to load product details right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    dateEl?.addEventListener("change", syncCustomDateVisibility);
    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        dd.username?.setValues([], true);
        cascadeFromUsername();
        if (dateEl) dateEl.value = "";
        if (dateFromEl) dateFromEl.value = "";
        if (dateToEl) dateToEl.value = "";
        syncCustomDateVisibility();
        if (statusEl) statusEl.value = "";
        syncDateAndStatusState();
        suChartMode = "amount";
        syncModeButtons();
        expandedBatchesByUser.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        if (mainTableCtrl) mainTableCtrl.setRows([]);
        else mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">Select filters and click Search.</td></tr>`;
        renderUsernameGraph([]);
    });

    document.querySelectorAll(".su-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            suChartMode = btn.dataset.mode === "percent" ? "percent" : "amount";
            syncModeButtons();
            renderUsernameGraph(lastSearchRows);
        });
    });

    mainBody?.addEventListener("click", (e) => {
        const expBtn = e.target.closest(".su-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".su-batch-link");
        if (batchLink) openBatchProductPopup(batchLink.dataset.batchId || "");
    });

    modalBody?.addEventListener("click", (e) => {
        const thumb = e.target.closest(".su-qr-thumb");
        if (!thumb) return;
        const idx = Number(thumb.dataset.idx);
        if (!Number.isNaN(idx) && modalProductsCache[idx]) openSingleQrPreview(modalProductsCache[idx]);
    });

    printBatchQrBtn?.addEventListener("click", printBatchQrSheet);
    printSingleQrBtn?.addEventListener("click", printSingleQrSheet);
    closeSingleQrBtn?.addEventListener("click", () => { if (singleQrModal) singleQrModal.style.display = "none"; });
    singleQrModal?.addEventListener("click", (e) => { if (e.target === singleQrModal) singleQrModal.style.display = "none"; });

    closeModalBtn?.addEventListener("click", () => { modal.style.display = "none"; });
    modal?.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });

    loadInitialDropdowns();
})();
