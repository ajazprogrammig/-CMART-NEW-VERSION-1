(() => {
    const dateEl = document.getElementById("ssDate");
    const customDateRangeEl = document.getElementById("ssCustomDateRange");
    const dateFromEl = document.getElementById("ssDateFrom");
    const dateToEl = document.getElementById("ssDateTo");
    const statusEl = document.getElementById("ssStatus");

    const searchBtn = document.getElementById("ssSearchBtn");
    const resetBtn = document.getElementById("ssResetBtn");
    const loadHint = document.getElementById("ssLoadHint");
    const mainBody = document.getElementById("ssMainBody");
    const mainTable = mainBody?.closest("table") || document.getElementById("ssMainTable");
    const mainFoot = document.getElementById("ssMainFoot");
    const pagerEl = document.getElementById("ssPagination");

    const modal = document.getElementById("ssProductModal");
    const modalTitle = document.getElementById("ssModalTitle");
    const modalTable = document.getElementById("ssModalTable");
    const modalBody = document.getElementById("ssModalBody");
    const modalFoot = document.getElementById("ssModalFoot");
    const modalPagerEl = document.getElementById("ssModalPagination");
    const closeModalBtn = document.getElementById("ssCloseModalBtn");
    const printBatchQrBtn = document.getElementById("ssPrintBatchQrBtn");

    const singleQrModal = document.getElementById("ssSingleQrModal");
    const singleQrTitle = document.getElementById("ssSingleQrTitle");
    const singleQrImg = document.getElementById("ssSingleQrImg");
    const singleQrMeta = document.getElementById("ssSingleQrMeta");
    const printSingleQrBtn = document.getElementById("ssPrintSingleQrBtn");
    const closeSingleQrBtn = document.getElementById("ssCloseSingleQrBtn");

    let initRows = [];
    let dropdownIndex = null;
    let ssChart = null;
    let ssChartMode = "amount"; // "amount" | "percent"
    let lastSearchRows = [];
    let mainTableCtrl = null;
    let modalTableCtrl = null;
    let activeModalBatchId = "";
    let modalProductsCache = [];
    let activeSingleQrItem = null;
    const expandedBatchesBySupplier = new Map();

    const ddContainers = {
        supplier: "ssSupplierDd",
        product: "ssProductDd",
        username: "ssUsernameDd",
        category: "ssCategoryDd",
        brand: "ssBrandDd",
        location: "ssLocationDd"
    };

    const dd = {
        supplier: null,
        product: null,
        username: null,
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
        document.querySelectorAll(".ss-mode-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === ssChartMode);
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
            supplier: new Map(),
            product: new Map(),
            username: new Map(),
            category: new Map(),
            brand: new Map(),
            location: new Map()
        };
        const suppliers = new Set();

        for (const r of rows) {
            const sLabel = String(r.supplierName ?? "").trim();
            if (sLabel) {
                suppliers.add(sLabel);
                if (Number(r.supplierId) > 0) ids.supplier.set(sLabel, Number(r.supplierId));
            }
            const pLabel = String(r.productName ?? "").trim();
            if (pLabel && Number(r.productId) > 0) ids.product.set(pLabel, Number(r.productId));
            const uLabel = String(r.username ?? "").trim();
            if (uLabel && Number(r.userId) > 0) ids.username.set(uLabel, Number(r.userId));
            const cLabel = String(r.categoryName ?? "").trim();
            if (cLabel && Number(r.categoryId) > 0) ids.category.set(cLabel, Number(r.categoryId));
            const bLabel = String(r.brandName ?? "").trim();
            if (bLabel && Number(r.brandId) > 0) ids.brand.set(bLabel, Number(r.brandId));
            const lLabel = String(r.locationLabel ?? "").trim();
            if (lLabel && Number(r.locationId) > 0) ids.location.set(lLabel, Number(r.locationId));
        }

        const collectLabels = (subset, key) => Array.from(
            new Set(subset.map((r) => String(r[key] ?? "").trim()).filter(Boolean))
        );

        return {
            suppliers: Array.from(suppliers),
            ids,
            getProducts: (sList) => {
                if (!sList.length) return [];
                return collectLabels(rows.filter((r) => sList.includes(String(r.supplierName ?? ""))), "productName");
            },
            getUsers: (sList, pList) => {
                if (!sList.length || !pList.length) return [];
                return collectLabels(rows.filter((r) =>
                    sList.includes(String(r.supplierName ?? "")) && pList.includes(String(r.productName ?? ""))
                ), "username");
            },
            getCategories: (sList, pList, uList) => {
                if (!sList.length || !pList.length || !uList.length) return [];
                return collectLabels(rows.filter((r) =>
                    sList.includes(String(r.supplierName ?? ""))
                    && pList.includes(String(r.productName ?? ""))
                    && uList.includes(String(r.username ?? ""))
                ), "categoryName");
            },
            getBrands: (sList, pList, uList, cList) => {
                if (!sList.length || !pList.length || !uList.length || !cList.length) return [];
                return collectLabels(rows.filter((r) =>
                    sList.includes(String(r.supplierName ?? ""))
                    && pList.includes(String(r.productName ?? ""))
                    && uList.includes(String(r.username ?? ""))
                    && cList.includes(String(r.categoryName ?? ""))
                ), "brandName");
            },
            getLocations: (sList, pList, uList, cList, bList) => {
                if (!sList.length || !pList.length || !uList.length || !cList.length || !bList.length) return [];
                return collectLabels(rows.filter((r) =>
                    sList.includes(String(r.supplierName ?? ""))
                    && pList.includes(String(r.productName ?? ""))
                    && uList.includes(String(r.username ?? ""))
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
            username: "-- Select Username --",
            category: "-- Select Category --",
            brand: "-- Select Brand --",
            location: "-- Select Location --"
        };
        for (const k of keys) {
            setDropdownEnabled(k, dd[k], false, labels[k]);
        }
        syncDateAndStatusState();
    }

    function cascadeFromSupplier() {
        const s = dd.supplier?.getValues() ?? [];
        if (!s.length || !dropdownIndex) {
            disableAndClearFrom(["product", "username", "category", "brand", "location"]);
            return;
        }
        const products = dropdownIndex.getProducts(s);
        const prev = (dd.product?.getValues() ?? []).filter((x) => products.includes(x));
        setDropdownEnabled("product", dd.product, products.length > 0, "-- Select Product --");
        dd.product.setItems(toOptions(products), prev);
        cascadeFromProduct();
    }

    function cascadeFromProduct() {
        const s = dd.supplier?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        if (!s.length || !p.length || !dropdownIndex) {
            disableAndClearFrom(["username", "category", "brand", "location"]);
            return;
        }
        const users = dropdownIndex.getUsers(s, p);
        const prev = (dd.username?.getValues() ?? []).filter((x) => users.includes(x));
        setDropdownEnabled("username", dd.username, users.length > 0, "-- Select Username --");
        dd.username.setItems(toOptions(users), prev);
        cascadeFromUsername();
    }

    function cascadeFromUsername() {
        const s = dd.supplier?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        if (!s.length || !p.length || !u.length || !dropdownIndex) {
            disableAndClearFrom(["category", "brand", "location"]);
            return;
        }
        const categories = dropdownIndex.getCategories(s, p, u);
        const prev = (dd.category?.getValues() ?? []).filter((x) => categories.includes(x));
        setDropdownEnabled("category", dd.category, categories.length > 0, "-- Select Category --");
        dd.category.setItems(toOptions(categories), prev);
        cascadeFromCategory();
    }

    function cascadeFromCategory() {
        const s = dd.supplier?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        const c = dd.category?.getValues() ?? [];
        if (!s.length || !p.length || !u.length || !c.length || !dropdownIndex) {
            disableAndClearFrom(["brand", "location"]);
            return;
        }
        const brands = dropdownIndex.getBrands(s, p, u, c);
        const prev = (dd.brand?.getValues() ?? []).filter((x) => brands.includes(x));
        setDropdownEnabled("brand", dd.brand, brands.length > 0, "-- Select Brand --");
        dd.brand.setItems(toOptions(brands), prev);
        cascadeFromBrand();
    }

    function cascadeFromBrand() {
        const s = dd.supplier?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        const c = dd.category?.getValues() ?? [];
        const b = dd.brand?.getValues() ?? [];
        if (!s.length || !p.length || !u.length || !c.length || !b.length || !dropdownIndex) {
            disableAndClearFrom(["location"]);
            return;
        }
        const locations = dropdownIndex.getLocations(s, p, u, c, b);
        const prev = (dd.location?.getValues() ?? []).filter((x) => locations.includes(x));
        setDropdownEnabled("location", dd.location, locations.length > 0, "-- Select Location --");
        dd.location.setItems(toOptions(locations), prev);
        syncDateAndStatusState();
    }

    function initDropdownInstances() {
        if (!window.CmartDropdown) return;
        const defs = [
            ["supplier", "ssSupplier", "-- Select Supplier --", "Search supplier...", cascadeFromSupplier],
            ["product", "ssProduct", "-- Select Product --", "Search product...", cascadeFromProduct],
            ["username", "ssUsername", "-- Select Username --", "Search username...", cascadeFromUsername],
            ["category", "ssCategory", "-- Select Category --", "Search category...", cascadeFromCategory],
            ["brand", "ssBrand", "-- Select Brand --", "Search brand...", cascadeFromBrand],
            ["location", "ssLocation", "-- Select Location --", "Search location...", syncDateAndStatusState]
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
            const res = await fetch("/api/sale/supplier/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const payload = res.ok ? await res.json() : {};
            initRows = unwrapRows(payload);
            dropdownIndex = buildDropdownIndex(initRows);

            dd.supplier?.setItems(toOptions(dropdownIndex.suppliers), []);
            cascadeFromSupplier();

            if (loadHint) loadHint.textContent = `${dropdownIndex.suppliers.length} suppliers loaded`;
            await handlePayloadNotice(payload, "Dropdown Notice");
        } catch (err) {
            console.error("Failed to load supplier sale dropdowns:", err);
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
        const supplierIds = selectedIds("supplier", dd.supplier?.getValues());
        const productIds = selectedIds("product", dd.product?.getValues());
        const userIds = selectedIds("username", dd.username?.getValues());
        const categoryIds = selectedIds("category", dd.category?.getValues());
        const brandIds = selectedIds("brand", dd.brand?.getValues());
        const locationIds = selectedIds("location", dd.location?.getValues());

        if (supplierIds.length) qs.set("supplierId", supplierIds.join(","));
        if (productIds.length) qs.set("productId", productIds.join(","));
        if (userIds.length) qs.set("userId", userIds.join(","));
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
                { type: "distinct", key: "supplierName", suffix: "" },
                { type: "sum", key: "sale", prefix: "₹", decimals: 2 },
                { type: "distinct", key: "status", suffix: "" }
            ]
        });
    }

    function buildBatchSubTableHtml(batches) {
        if (!Array.isArray(batches) || !batches.length) {
            return `<td colspan="4">No batch records found for this supplier.</td>`;
        }
        const bodyHtml = batches.map((b) => `
            <tr>
                <td><a href="javascript:void(0)" class="ss-batch-link" data-batch-id="${escapeHtml(b.batchId)}">${escapeHtml(b.batchId)}</a></td>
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
                <table class="ss-sub-table">
                    <thead>
                    <tr>
                        <th>Batch ID</th><th>Product Name</th><th>Supplier</th><th>Invoice No</th>
                        <th>Purchase Date</th><th>Mfg Date</th><th>Expiry Date</th><th>Purchase Price</th>
                        <th>MRP</th><th>Selling Price</th><th>Qty Received</th><th>Qty Available</th>
                        <th>Sold Qty</th><th>Sold Amount</th><th>Status</th>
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
                const sid = String(r.supplierId ?? "");
                const active = String(r.status).toLowerCase() === "active";
                const isExpanded = expandedBatchesBySupplier.has(sid);

                const frag = document.createDocumentFragment();
                const tr = document.createElement("tr");
                tr.dataset.supplierId = sid;
                tr.innerHTML = `
                    <td style="text-align:center;">
                        <button type="button" class="ss-expand-btn ${isExpanded ? "open" : ""}" data-supplier-id="${escapeHtml(sid)}" title="Show batches">${isExpanded ? "v" : "&gt;"}</button>
                    </td>
                    <td>${escapeHtml(r.supplierName)}</td>
                    <td>
                        <a href="javascript:void(0)" class="ss-sale-link"
                           data-supplier-id="${escapeHtml(sid)}"
                           data-supplier-name="${escapeHtml(r.supplierName)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="ss-badge ${active ? "ss-badge-active" : "ss-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                `;
                frag.appendChild(tr);

                if (isExpanded) {
                    const subRow = document.createElement("tr");
                    subRow.className = "ss-sub-row";
                    subRow.innerHTML = buildBatchSubTableHtml(expandedBatchesBySupplier.get(sid));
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
                    emptyHtml: `<tr><td colspan="4" class="ss-empty">No supplier sale records found.</td></tr>`,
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
            mainBody.innerHTML = `<tr><td colspan="4" class="ss-empty">No supplier sale records found.</td></tr>`;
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
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="ss-qr-thumb" data-idx="${idx}" style="cursor:pointer;" title="Click to preview & print QR" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
                    emptyHtml: `<tr><td colspan="14" class="ss-empty">No products found for this batch.</td></tr>`,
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
            modalBody.innerHTML = `<tr><td colspan="14" class="ss-empty">No products found for this batch.</td></tr>`;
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

    function renderSupplierGraph(rows) {
        const card = document.getElementById("ssChartCard");
        const canvas = document.getElementById("ssSaleChart");
        const subtitle = document.getElementById("ssChartSubtitle");
        if (!card || !canvas) return;

        const list = Array.isArray(rows) ? rows : [];
        lastSearchRows = list;

        if (!list.length) {
            card.style.display = "none";
            if (ssChart) { ssChart.destroy(); ssChart = null; }
            return;
        }
        card.style.display = "block";

        const normalized = list.map((r) => ({
            supplierName: String(r.supplierName ?? "-"),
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

        document.getElementById("ssKpiSale").textContent = `₹${totalSale.toFixed(2)}`;
        document.getElementById("ssKpiPurchase").textContent = `₹${totalPurchase.toFixed(2)}`;
        const plEl = document.getElementById("ssKpiPL");
        plEl.textContent = `${totalPL < 0 ? "-" : ""}₹${Math.abs(totalPL).toFixed(2)}`;
        plEl.className = `ss-kpi-value ${totalPL < 0 ? "ss-kpi-loss" : "ss-kpi-profit"}`;
        document.getElementById("ssKpiSuppliers").textContent = String(normalized.length);

        const plotRows = [...normalized].sort((a, b) => b.sale - a.sale).slice(0, 12);
        const isMarginMode = ssChartMode === "percent";
        if (subtitle) {
            subtitle.textContent = isMarginMode
                ? `${normalized.length} supplier(s) — showing Profit & Discount (%) for top ${plotRows.length}`
                : `${normalized.length} supplier(s) — showing Sale & Profit/Loss for top ${plotRows.length}`;
        }

        canvas.style.minWidth = `${Math.max(680, plotRows.length * 120)}px`;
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

        if (ssChart) ssChart.destroy();
        ssChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.supplierName), datasets: isMarginMode ? marginDatasets : amountDatasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: { title: { display: true, text: "Supplier" } },
                    yAmt: { display: !isMarginMode, position: "left", beginAtZero: true },
                    yPct: { display: isMarginMode, position: "right", beginAtZero: true, suggestedMax: 100, grid: { drawOnChartArea: isMarginMode } }
                }
            }
        });
    }

    async function searchSales() {
        expandedBatchesBySupplier.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        mainBody.innerHTML = `<tr><td colspan="4" class="ss-empty">Loading...</td></tr>`;
        showCommonWaiting("Searching supplier sale records...");
        try {
            const qs = buildFilterParams();
            const url = qs.toString() ? `/api/sale/supplier/search?${qs.toString()}` : "/api/sale/supplier/search";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            const payload = res.ok ? await res.json() : {};
            const safeRows = unwrapRows(payload);
            renderMainTable(safeRows);
            renderSupplierGraph(safeRows);
            await handlePayloadNotice(payload, "Search Notice");
        } catch (err) {
            console.error("Supplier sale search failed:", err);
            renderMainTableFooter([]);
            mainBody.innerHTML = `<tr><td colspan="4" class="ss-empty">Failed to load sale data.</td></tr>`;
            renderSupplierGraph([]);
            hideCommonWaiting();
            await showPopupAlert("Unable to load supplier sale report right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    function openSupplierSalePopup({ supplierName, rows, fallbackTotalSale }) {
        document.getElementById("ssSaleBillModal")?.remove();
        const list = Array.isArray(rows) ? rows : [];
        const totalSale = list.length
            ? list.reduce((s, r) => s + toNum(r.soldAmount ?? r.saleAmount ?? r.sellingPrice), 0)
            : toNum(fallbackTotalSale);

        const rowsHtml = list.length
            ? list.map((r, i) => `
                <tr>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${i + 1}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
                        <a href="javascript:void(0)" class="ss-popup-batch-link" data-batch-id="${escapeHtml(r.batchId)}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(r.batchId ?? "-")}</a>
                    </td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(r.productName ?? "-")}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.soldAmount ?? r.saleAmount ?? r.sellingPrice).toFixed(2)}</td>
                </tr>`).join("")
            : `<tr><td colspan="5" style="padding:14px;text-align:center;color:#64748b;">No sale records found for this supplier.</td></tr>`;

        const backdrop = document.createElement("div");
        backdrop.id = "ssSaleBillModal";
        backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;";
        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 18px 40px rgba(0,0,0,0.3);max-height:88vh;display:flex;flex-direction:column;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:18px;font-weight:700;">Sale — ${escapeHtml(supplierName)}</h3>
                    <button type="button" id="ssBillCloseTop" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
                </div>
                <div style="overflow:auto;border:1px solid #cbd5e1;border-radius:8px;">
                    <table style="width:100%;border-collapse:collapse;font-size:13px;">
                        <thead style="background:#0f172a;color:#fff;position:sticky;top:0;">
                            <tr>
                                <th style="padding:9px;text-align:left;">#</th>
                                <th style="padding:9px;text-align:left;">Batch ID</th>
                                <th style="padding:9px;text-align:left;">Product Name</th>
                                <th style="padding:9px;text-align:right;">MRP</th>
                                <th style="padding:9px;text-align:right;">Sale Amt</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                        <tfoot style="background:#f1f5f9;font-weight:700;">
                            <tr>
                                <td colspan="4" style="padding:10px;text-align:right;">Total</td>
                                <td style="padding:10px;text-align:right;">₹${totalSale.toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <div style="display:flex;justify-content:flex-end;margin-top:14px;">
                    <button type="button" id="ssBillCloseBottom" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        const close = () => backdrop.remove();
        backdrop.querySelector("#ssBillCloseTop")?.addEventListener("click", close);
        backdrop.querySelector("#ssBillCloseBottom")?.addEventListener("click", close);
        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
        backdrop.querySelector("tbody")?.addEventListener("click", (e) => {
            const bLink = e.target.closest(".ss-popup-batch-link");
            if (!bLink) return;
            close();
            openBatchProductPopup(bLink.dataset.batchId || "");
        });
    }

    async function handleSaleClick(link) {
        const supplierId = link.dataset.supplierId || "";
        const supplierName = link.dataset.supplierName || "";
        const fallbackTotalSale = link.dataset.sale || 0;
        if (!supplierId) return;

        let rows = [];
        showCommonWaiting("Loading sale details...");
        try {
            const qs = buildFilterParams();
            qs.delete("supplierId");
            const res = await fetch(`/api/sale/supplier/${encodeURIComponent(supplierId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            if (res.ok) {
                const payload = await res.json().catch(() => []);
                rows = unwrapRows(payload);
            }
        } catch (err) {
            console.error("Failed to fetch supplier sale breakdown:", err);
        } finally {
            hideCommonWaiting();
        }
        openSupplierSalePopup({ supplierName, rows, fallbackTotalSale });
    }

    async function toggleBatchSubTable(btn) {
        const supplierId = btn.dataset.supplierId;
        const parentRow = btn.closest("tr");
        if (!supplierId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("ss-sub-row")) {
            existingSub.remove();
            expandedBatchesBySupplier.delete(supplierId);
            btn.classList.remove("open");
            btn.textContent = ">";
            return;
        }

        btn.classList.add("open");
        btn.textContent = "v";
        const subRow = document.createElement("tr");
        subRow.className = "ss-sub-row";
        subRow.innerHTML = `<td colspan="4">Loading batch details...</td>`;
        parentRow.insertAdjacentElement("afterend", subRow);

        showCommonWaiting("Loading batch details...");
        try {
            const qs = buildFilterParams();
            qs.delete("supplierId");
            const res = await fetch(`/api/sale/supplier/${encodeURIComponent(supplierId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : {};
            const batches = unwrapRows(payload);

            if (!batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this supplier.</td>`;
                await handlePayloadNotice(payload, "Batch Notice");
                return;
            }

            expandedBatchesBySupplier.set(supplierId, batches);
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
        modalBody.innerHTML = `<tr><td colspan="14" class="ss-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        showCommonWaiting("Loading product details...");
        try {
            const res = await fetch(`/api/sale/supplier/batch/${encodeURIComponent(batchId)}/products`, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : [];
            const products = unwrapRows(payload);
            renderModalProductsTable(products);
            await handlePayloadNotice(payload, "Product Notice");
        } catch (err) {
            console.error("Failed to load popup products:", err);
            renderModalTableFooter([]);
            if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
            modalBody.innerHTML = `<tr><td colspan="14" class="ss-empty">Failed to load product details.</td></tr>`;
            hideCommonWaiting();
            await showPopupAlert("Unable to load product details right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    dateEl?.addEventListener("change", syncCustomDateVisibility);
    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        dd.supplier?.setValues([], true);
        cascadeFromSupplier();
        if (dateEl) dateEl.value = "";
        if (dateFromEl) dateFromEl.value = "";
        if (dateToEl) dateToEl.value = "";
        syncCustomDateVisibility();
        if (statusEl) statusEl.value = "";
        syncDateAndStatusState();
        ssChartMode = "amount";
        syncModeButtons();
        expandedBatchesBySupplier.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        if (mainTableCtrl) mainTableCtrl.setRows([]);
        else mainBody.innerHTML = `<tr><td colspan="4" class="ss-empty">Select filters and click Search.</td></tr>`;
        renderSupplierGraph([]);
    });

    document.querySelectorAll(".ss-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            ssChartMode = btn.dataset.mode === "percent" ? "percent" : "amount";
            syncModeButtons();
            renderSupplierGraph(lastSearchRows);
        });
    });

    mainBody?.addEventListener("click", (e) => {
        const saleLink = e.target.closest(".ss-sale-link");
        if (saleLink) { handleSaleClick(saleLink); return; }
        const expBtn = e.target.closest(".ss-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".ss-batch-link");
        if (batchLink) openBatchProductPopup(batchLink.dataset.batchId || "");
    });

    modalBody?.addEventListener("click", (e) => {
        const thumb = e.target.closest(".ss-qr-thumb");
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