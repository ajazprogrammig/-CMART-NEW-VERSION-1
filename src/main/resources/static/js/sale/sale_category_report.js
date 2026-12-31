(() => {
    const dateEl = document.getElementById("scDate");
    const customDateRangeEl = document.getElementById("scCustomDateRange");
    const dateFromEl = document.getElementById("scDateFrom");
    const dateToEl = document.getElementById("scDateTo");
    const statusEl = document.getElementById("scStatus");

    const searchBtn = document.getElementById("scSearchBtn");
    const resetBtn = document.getElementById("scResetBtn");
    const loadHint = document.getElementById("scLoadHint");
    const mainBody = document.getElementById("scMainBody");
    const mainTable = mainBody?.closest("table") || document.getElementById("scMainTable");
    const mainFoot = document.getElementById("scMainFoot");
    const pagerEl = document.getElementById("scPagination");

    const modal = document.getElementById("scProductModal");
    const modalTitle = document.getElementById("scModalTitle");
    const modalTable = document.getElementById("scModalTable");
    const modalBody = document.getElementById("scModalBody");
    const modalFoot = document.getElementById("scModalFoot");
    const modalPagerEl = document.getElementById("scModalPagination");
    const closeModalBtn = document.getElementById("scCloseModalBtn");
    const printBatchQrBtn = document.getElementById("scPrintBatchQrBtn");

    const singleQrModal = document.getElementById("scSingleQrModal");
    const singleQrTitle = document.getElementById("scSingleQrTitle");
    const singleQrImg = document.getElementById("scSingleQrImg");
    const singleQrMeta = document.getElementById("scSingleQrMeta");
    const printSingleQrBtn = document.getElementById("scPrintSingleQrBtn");
    const closeSingleQrBtn = document.getElementById("scCloseSingleQrBtn");

    const common = window.CmartCommon || window;
    const escapeHtml = common.escapeHtml;
    const toNum = common.toNum;
    const toList = common.toList;
    const unwrapRows = common.unwrapRows;
    const averageNumericColumn = common.averageNumericColumn;
    const resolveDateRange = common.resolveDateRange;
    const handlePayloadNotice = common.handlePayloadNotice;
    const resolveBillImageSrc = common.resolveBillImageSrc;
    const openBillImagePrintModal = common.openBillImagePrintModal;

    let allRows = [];
    let dropdownTree = { Category: {} };
    let dropdownIndex = null;
    let scChart = null;
    let scChartMode = "amount";
    let lastSearchRows = [];
    let mainTableCtrl = null;
    let modalTableCtrl = null;
    let activeModalBatchId = "";
    let modalProductsCache = [];
    let activeSingleQrItem = null;
    const expandedBatchesByCategory = new Map();

    const ddContainers = {
        category: "scCategoryDd",
        product: "scProductDd",
        supplier: "scSupplierDd",
        username: "scUsernameDd",
        brand: "scBrandDd",
        location: "scLocationDd"
    };

    const ddAttrs = {
        category: ["data-options", "data-category-product"],
        product: ["data-options", "data-product-supplier"],
        supplier: ["data-options", "data-supplier-username"],
        username: ["data-options", "data-username-brand"],
        brand: ["data-options", "data-brand-location"],
        location: ["data-options"]
    };

    const dd = {
        category: null,
        product: null,
        supplier: null,
        username: null,
        brand: null,
        location: null
    };

    const showCommonWaiting = (text = "Please wait...") => {
        if (typeof common.showWaitingCircle === "function") common.showWaitingCircle(text);
    };

    const hideCommonWaiting = () => {
        if (typeof common.hideWaitingCircle === "function") common.hideWaitingCircle();
    };

    function syncModeButtons() {
        document.querySelectorAll(".sc-mode-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === scChartMode);
        });
    }

    function ensureDatePlaceholder() {
        const firstOpt = dateEl?.options?.[0];
        if (firstOpt && firstOpt.value === "") firstOpt.textContent = "Select Date";
    }

    function showPopupAlert(message, type = "warning", title = "Required Filters") {
        if (typeof common.myalert === "function") return common.myalert({ title, message, type });
        window.alert(message);
        return Promise.resolve();
    }

    function validateDropdownFilters() {
        const checks = [
            { key: "category", label: "1. Category" },
            { key: "product", label: "2. Product" },
            { key: "supplier", label: "3. Supplier" },
            { key: "username", label: "4. Username" },
            { key: "brand", label: "5. Brand" },
            { key: "location", label: "6. Location" }
        ];
        const missing = checks
            .filter(({ key }) => !(dd[key]?.getValues?.() ?? []).length)
            .map(({ label }) => label);

        const dateVal = dateEl?.value?.trim() || "";
        if (!dateVal) {
            missing.push("7. Date");
        } else if (dateVal === "custom") {
            if (!dateFromEl?.value) missing.push("7. Date (From)");
            if (!dateToEl?.value) missing.push("7. Date (To)");
        }
        if (!statusEl?.value?.trim()) missing.push("8. Status");

        if (!missing.length) return true;
        showPopupAlert(
            `Please select the following before searching:\n• ${missing.join("\n• ")}`,
            "warning",
            "Required Filters"
        );
        return false;
    }

    function syncCustomDateVisibility() {
        const isCustom = dateEl?.value === "custom";
        if (!customDateRangeEl) return;
        customDateRangeEl.style.display = isCustom ? "flex" : "none";
        if (isCustom && dateFromEl && typeof dateFromEl.showPicker === "function") {
            dateFromEl.focus();
            try { dateFromEl.showPicker(); } catch (_) {}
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

    function extractCategoryTree(payload) {
        if (!payload || typeof payload !== "object") return { Category: {} };
        if (payload.Category && typeof payload.Category === "object") return payload;
        if (payload.rows && typeof payload.rows === "object" && !Array.isArray(payload.rows) && payload.rows.Category) {
            return payload.rows;
        }
        if (payload.data?.Category && typeof payload.data.Category === "object") return payload.data;
        if (payload.data?.rows?.Category && typeof payload.data.rows.Category === "object") return payload.data.rows;
        return { Category: {} };
    }

    function buildDropdownIndexFromTree(payload) {
        const categoryTree = payload?.Category && typeof payload.Category === "object" ? payload.Category : {};
        const categorySet = new Set();
        const c2p = new Map(), p2s = new Map(), s2u = new Map(), u2b = new Map(), b2l = new Map();
        const cpSet = new Map(), cpsSet = new Map(), cpsuSet = new Map(), cpsubSet = new Map();
        const ids = {
            category: new Map(), product: new Map(), supplier: new Map(),
            username: new Map(), brand: new Map(), location: new Map()
        };

        const addEdge = (map, key, val) => {
            let b = map.get(key);
            if (!b) { b = new Set(); map.set(key, b); }
            b.add(val);
        };
        const saveId = (levelMap, label, node) => {
            const rawId = node && typeof node === "object" ? node.id : null;
            if (rawId != null && Number(rawId) > 0) levelMap.set(label, Number(rawId));
        };

        for (const [categoryName, cNode] of Object.entries(categoryTree)) {
            const productsObj = cNode?.children && typeof cNode.children === "object" ? cNode.children : cNode;
            if (!productsObj || typeof productsObj !== "object") continue;
            categorySet.add(categoryName);
            saveId(ids.category, categoryName, cNode);

            for (const [productName, pNode] of Object.entries(productsObj)) {
                const suppliersObj = pNode?.children && typeof pNode.children === "object" ? pNode.children : pNode;
                if (!suppliersObj || typeof suppliersObj !== "object") continue;
                saveId(ids.product, productName, pNode);
                addEdge(c2p, categoryName, productName);

                for (const [supplierName, sNode] of Object.entries(suppliersObj)) {
                    const usersObj = sNode?.children && typeof sNode.children === "object" ? sNode.children : sNode;
                    if (!usersObj || typeof usersObj !== "object") continue;
                    saveId(ids.supplier, supplierName, sNode);
                    addEdge(p2s, productName, supplierName);
                    addEdge(cpSet, `${categoryName}\0${productName}`, supplierName);

                    for (const [username, uNode] of Object.entries(usersObj)) {
                        const brandsObj = uNode?.children && typeof uNode.children === "object" ? uNode.children : uNode;
                        if (!brandsObj || typeof brandsObj !== "object") continue;
                        saveId(ids.username, username, uNode);
                        addEdge(s2u, supplierName, username);
                        addEdge(cpsSet, `${categoryName}\0${productName}\0${supplierName}`, username);

                        for (const [brandName, bNode] of Object.entries(brandsObj)) {
                            const locations = Array.isArray(bNode)
                                ? bNode
                                : (Array.isArray(bNode?.locations) ? bNode.locations : []);
                            saveId(ids.brand, brandName, bNode);
                            addEdge(u2b, username, brandName);
                            const cpsuKey = `${categoryName}\0${productName}\0${supplierName}\0${username}`;
                            addEdge(cpsuSet, cpsuKey, brandName);

                            const cpsubKey = `${cpsuKey}\0${brandName}`;
                            for (const item of locations) {
                                const loc = typeof item === "string" ? item : item?.label;
                                if (!loc) continue;
                                if (item && typeof item === "object") saveId(ids.location, loc, item);
                                addEdge(b2l, brandName, loc);
                                addEdge(cpsubSet, cpsubKey, loc);
                            }
                        }
                    }
                }
            }
        }

        const toArr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
        const collect = (map, prefixes) => {
            const out = new Set();
            for (const prefix of prefixes) for (const item of map.get(prefix) ?? []) out.add(item);
            return Array.from(out);
        };

        return {
            Category: Array.from(categorySet),
            ids,
            byCategory: c2p, byProduct: p2s, bySupplier: s2u, byUsername: u2b, byBrand: b2l,
            getProducts: (cList) => collect(c2p, toArr(cList)),
            getSuppliers: (cList, pList) => collect(cpSet, toArr(cList).flatMap((c) => toArr(pList).map((p) => `${c}\0${p}`))),
            getUsers: (cList, pList, sList) => collect(cpsSet, toArr(cList).flatMap((c) => toArr(pList).flatMap((p) => toArr(sList).map((s) => `${c}\0${p}\0${s}`)))),
            getBrands: (cList, pList, sList, uList) => collect(cpsuSet, toArr(cList).flatMap((c) => toArr(pList).flatMap((p) => toArr(sList).flatMap((s) => toArr(uList).map((u) => `${c}\0${p}\0${s}\0${u}`))))),
            getLocations: (cList, pList, sList, uList, bList) => collect(cpsubSet, toArr(cList).flatMap((c) => toArr(pList).flatMap((p) => toArr(sList).flatMap((s) => toArr(uList).flatMap((u) => toArr(bList).map((b) => `${c}\0${p}\0${s}\0${u}\0${b}`))))))
        };
    }

    const toOptions = (values) => (Array.isArray(values) ? values : []).map((v) => ({ value: v, label: v }));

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

    function clearDropdownTagState(key) {
        const host = document.getElementById(ddContainers[key]);
        if (!host) return;
        for (const attr of ddAttrs[key] || []) host.removeAttribute(attr);
    }

    function setTagAttr(host, attr, list) {
        if (!host) return;
        const items = toList(list);
        if (!items.length) host.removeAttribute(attr);
        else host.setAttribute(attr, `[${items.join(", ")}]`);
    }

    function syncTag(key, attr, values, map) {
        const host = document.getElementById(ddContainers[key]);
        if (!host || !dropdownIndex) return;
        const list = toList(values);
        if (!list.length) { clearDropdownTagState(key); return; }
        setTagAttr(host, "data-options", list);
        if (attr && map) {
            const mapped = Array.from(new Set(list.flatMap((v) => toList(map.get(v)))));
            setTagAttr(host, attr, mapped);
        }
    }

    function disableAndClearFrom(keys) {
        const labels = {
            product: "-- Select Product --",
            supplier: "-- Select Supplier --",
            username: "-- Select Username --",
            brand: "-- Select Brand --",
            location: "-- Select Location --"
        };
        for (const k of keys) {
            setDropdownEnabled(k, dd[k], false, labels[k]);
            clearDropdownTagState(k);
        }
        syncDateAndStatusState();
    }

    function cascadeFromCategory() {
        const c = dd.category?.getValues() ?? [];
        syncTag("category", "data-category-product", c, dropdownIndex?.byCategory);
        if (!c.length || !dropdownIndex) {
            disableAndClearFrom(["product", "supplier", "username", "brand", "location"]);
            return;
        }
        const products = dropdownIndex.getProducts(c);
        const prev = (dd.product?.getValues() ?? []).filter((p) => products.includes(p));
        setDropdownEnabled("product", dd.product, products.length > 0, "-- Select Product --");
        dd.product.setItems(toOptions(products), prev);
        syncTag("product", "data-product-supplier", products, dropdownIndex.byProduct);
        cascadeFromProduct();
    }

    function cascadeFromProduct() {
        const c = dd.category?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        if (!c.length || !p.length || !dropdownIndex) {
            disableAndClearFrom(["supplier", "username", "brand", "location"]);
            return;
        }
        const suppliers = dropdownIndex.getSuppliers(c, p);
        const prev = (dd.supplier?.getValues() ?? []).filter((s) => suppliers.includes(s));
        setDropdownEnabled("supplier", dd.supplier, suppliers.length > 0, "-- Select Supplier --");
        dd.supplier.setItems(toOptions(suppliers), prev);
        syncTag("supplier", "data-supplier-username", suppliers, dropdownIndex.bySupplier);
        cascadeFromSupplier();
    }

    function cascadeFromSupplier() {
        const c = dd.category?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        if (!c.length || !p.length || !s.length || !dropdownIndex) {
            disableAndClearFrom(["username", "brand", "location"]);
            return;
        }
        const users = dropdownIndex.getUsers(c, p, s);
        const prev = (dd.username?.getValues() ?? []).filter((u) => users.includes(u));
        setDropdownEnabled("username", dd.username, users.length > 0, "-- Select Username --");
        dd.username.setItems(toOptions(users), prev);
        syncTag("username", "data-username-brand", users, dropdownIndex.byUsername);
        cascadeFromUsername();
    }

    function cascadeFromUsername() {
        const c = dd.category?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        if (!c.length || !p.length || !s.length || !u.length || !dropdownIndex) {
            disableAndClearFrom(["brand", "location"]);
            return;
        }
        const brands = dropdownIndex.getBrands(c, p, s, u);
        const prev = (dd.brand?.getValues() ?? []).filter((b) => brands.includes(b));
        setDropdownEnabled("brand", dd.brand, brands.length > 0, "-- Select Brand --");
        dd.brand.setItems(toOptions(brands), prev);
        syncTag("brand", "data-brand-location", brands, dropdownIndex.byBrand);
        cascadeFromBrand();
    }

    function cascadeFromBrand() {
        const c = dd.category?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        const b = dd.brand?.getValues() ?? [];
        if (!c.length || !p.length || !s.length || !u.length || !b.length || !dropdownIndex) {
            disableAndClearFrom(["location"]);
            return;
        }
        const locations = dropdownIndex.getLocations(c, p, s, u, b);
        const prev = (dd.location?.getValues() ?? []).filter((l) => locations.includes(l));
        setDropdownEnabled("location", dd.location, locations.length > 0, "-- Select Location --");
        dd.location.setItems(toOptions(locations), prev);
        syncTag("location", null, locations, null);
        syncDateAndStatusState();
    }

    function initDropdownInstances() {
        if (!window.CmartDropdown) return;
        const defs = [
            ["category", "scCategory", "-- Select Category --", "Search category...", cascadeFromCategory],
            ["product", "scProduct", "-- Select Product --", "Search product...", cascadeFromProduct],
            ["supplier", "scSupplier", "-- Select Supplier --", "Search supplier...", cascadeFromSupplier],
            ["username", "scUsername", "-- Select Username --", "Search username...", cascadeFromUsername],
            ["brand", "scBrand", "-- Select Brand --", "Search brand...", cascadeFromBrand],
            ["location", "scLocation", "-- Select Location --", "Search location...", () => {
                syncTag("location", null, dd.location?.getValues() ?? [], null);
                syncDateAndStatusState();
            }]
        ];
        for (const [key, id, placeholder, searchPlaceholder, onChange] of defs) {
            dd[key] = window.CmartDropdown.create({
                containerId: ddContainers[key], id, placeholder, searchPlaceholder, multiple: true, onChange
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
            const res = await fetch("/api/sale/category/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            const payload = res.ok ? await res.json() : {};
            dropdownTree = extractCategoryTree(payload);
            dropdownIndex = buildDropdownIndexFromTree(dropdownTree);

            Object.keys(ddContainers).forEach(clearDropdownTagState);
            setTagAttr(document.getElementById(ddContainers.category), "data-options", dropdownIndex.Category);
            dd.category?.setItems(toOptions(dropdownIndex.Category), []);
            cascadeFromCategory();
            syncDateAndStatusState();

            if (loadHint) {
                loadHint.textContent = dropdownIndex.Category.length
                    ? `${dropdownIndex.Category.length} categories loaded`
                    : "0 categories loaded";
            }
            await handlePayloadNotice(payload, "Dropdown Notice");
        } catch (err) {
            console.error("Failed to load category sale dropdowns:", err);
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

    function buildFilterParams() {
        const qs = new URLSearchParams();
        const categoryIds = selectedIds("category", dd.category?.getValues());
        const productIds = selectedIds("product", dd.product?.getValues());
        const supplierIds = selectedIds("supplier", dd.supplier?.getValues());
        const userIds = selectedIds("username", dd.username?.getValues());
        const brandIds = selectedIds("brand", dd.brand?.getValues());
        const locationIds = selectedIds("location", dd.location?.getValues());

        if (categoryIds.length) qs.set("categoryId", categoryIds.join(","));
        if (productIds.length) qs.set("productId", productIds.join(","));
        if (supplierIds.length) qs.set("supplierId", supplierIds.join(","));
        if (userIds.length) qs.set("userId", userIds.join(","));
        if (brandIds.length) qs.set("brandId", brandIds.join(","));
        if (locationIds.length) qs.set("locationId", locationIds.join(","));

        const { startDate, endDate } = resolveDateRange(dateEl?.value, dateFromEl?.value, dateToEl?.value);
        if (startDate) qs.set("start_date", startDate);
        if (endDate) qs.set("end_date", endDate);
        if (statusEl?.value) qs.set("status", statusEl.value);
        return qs;
    }

    function renderMainTableFooter(rows) {
        if (typeof common.renderTableSummaryFooter !== "function") return;
        common.renderTableSummaryFooter({
            table: mainTable, tfoot: mainFoot, rows,
            columns: [
                { type: "label", text: "Total", align: "center" },
                { type: "distinct", key: "categoryName", suffix: "" },
                { type: "sum", key: "sale", prefix: "₹", decimals: 2 },
                { type: "distinct", key: "status", suffix: "" }
            ]
        });
    }

    function buildBatchSubTableHtml(batches, fallbackCategoryId = "") {
        if (!Array.isArray(batches) || !batches.length) {
            return `<td colspan="4">No batch records found for this category.</td>`;
        }
        const bodyHtml = batches.map((b) => {
            const cid = b.categoryId ?? b.category_id ?? fallbackCategoryId ?? "";
            return `
            <tr>
                <td><a href="javascript:void(0)" class="sc-batch-link" data-batch-id="${escapeHtml(b.batchId)}" data-category-id="${escapeHtml(cid)}">${escapeHtml(b.batchId)}</a></td>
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
            </tr>`;
        }).join("");

        const tempFoot = document.createElement("tfoot");
        if (typeof common.renderTableSummaryFooter === "function") {
            common.renderTableSummaryFooter({
                tfoot: tempFoot, rows: batches,
                columns: [
                    { type: "distinct", key: "batchId", suffix: "" },
                    { type: "distinct", key: "productName", suffix: "" },
                    { type: "distinct", key: "supplierName", suffix: "" },
                    { type: "distinct", key: "invoiceNo", suffix: "" },
                    { type: "label", text: "" }, { type: "label", text: "" }, { type: "label", text: "" },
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
                <table class="sc-sub-table">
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
        allRows = list;
        renderMainTableFooter(list);
        if (!mainTable || !mainBody) return;

        if (typeof common.attachTableSortAndPagination === "function") {
            const renderRow = (r) => {
                const cid = String(r.categoryId ?? "");
                const active = String(r.status).toLowerCase() === "active";
                const isExpanded = expandedBatchesByCategory.has(cid);

                const frag = document.createDocumentFragment();
                const tr = document.createElement("tr");
                tr.dataset.categoryId = cid;
                tr.innerHTML = `
                    <td style="text-align:center;">
                        <button type="button" class="sc-expand-btn ${isExpanded ? "open" : ""}" data-category-id="${escapeHtml(cid)}" title="Show batches">${isExpanded ? "v" : "&gt;"}</button>
                    </td>
                    <td>${escapeHtml(r.categoryName)}</td>
                    <td>
                        <a href="javascript:void(0)" class="sc-sale-link"
                           data-category-id="${escapeHtml(cid)}"
                           data-category-name="${escapeHtml(r.categoryName)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="sc-badge ${active ? "sc-badge-active" : "sc-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                `;
                frag.appendChild(tr);

                if (isExpanded) {
                    const subRow = document.createElement("tr");
                    subRow.className = "sc-sub-row";
                    subRow.innerHTML = buildBatchSubTableHtml(expandedBatchesByCategory.get(cid), cid);
                    frag.appendChild(subRow);
                }
                return frag;
            };

            if (!mainTableCtrl) {
                mainTableCtrl = common.attachTableSortAndPagination({
                    table: mainTable, tbody: mainBody, pagerEl, rows: list, renderRow,
                    emptyHtml: `<tr><td colspan="4" class="sc-empty">No category sale records found.</td></tr>`,
                    pageSize: 20, defaultSortKey: "sale", defaultSortDir: "desc"
                });
            } else {
                mainTableCtrl.setRows(list);
            }
        }
    }

    function renderModalTableFooter(rows) {
        if (typeof common.renderTableSummaryFooter !== "function") return;
        common.renderTableSummaryFooter({
            table: modalTable, tfoot: modalFoot, rows,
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

        if (typeof common.attachTableSortAndPagination === "function") {
            const renderRow = (p, idx) => {
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td>${idx + 1}</td>
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="sc-qr-thumb" data-idx="${idx}" style="cursor:pointer;" title="Click to preview & print QR" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
                modalTableCtrl = common.attachTableSortAndPagination({
                    table: modalTable, tbody: modalBody, pagerEl: modalPagerEl, rows: list, renderRow,
                    emptyHtml: `<tr><td colspan="14" class="sc-empty">No products found for this batch.</td></tr>`,
                    pageSize: 15, defaultSortKey: "qrCode", defaultSortDir: "asc"
                });
            } else {
                modalTableCtrl.setRows(list);
            }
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
        const items = typeof common.mapBatchProductsToItems === "function"
            ? common.mapBatchProductsToItems(modalProductsCache, activeModalBatchId)
            : modalProductsCache;
        if (typeof common.openQrPrintWindow === "function") common.openQrPrintWindow(activeModalBatchId, items);
    }

    function printSingleQrSheet() {
        if (!activeSingleQrItem || typeof common.openQrPrintWindow !== "function") return;
        const item = {
            index: 1,
            batchId: activeSingleQrItem.batchId || activeModalBatchId,
            qrCode: activeSingleQrItem.qrCode || "QR-1",
            productName: activeSingleQrItem.productName || "",
            mrp: activeSingleQrItem.mrp ?? 0,
            saleAmount: activeSingleQrItem.saleAmount ?? 0,
            imgSrc: activeSingleQrItem.qrImageBase64 || ""
        };
        common.openQrPrintWindow(item.qrCode, [item]);
    }

    function renderCategoryGraph(rows) {
        const card = document.getElementById("scChartCard");
        const canvas = document.getElementById("scSaleChart");
        const subtitle = document.getElementById("scChartSubtitle");
        if (!card || !canvas) return;

        const list = Array.isArray(rows) ? rows : [];
        lastSearchRows = list;
        if (!list.length) {
            card.style.display = "none";
            if (scChart) { scChart.destroy(); scChart = null; }
            return;
        }
        card.style.display = "block";

        const normalized = list.map((r) => ({
            categoryName: String(r.categoryName ?? "-"),
            sale: toNum(r.sale),
            purchase: toNum(r.purchaseAmount),
            profitLoss: toNum(r.profitLoss),
            profitPct: toNum(r.profitPercent),
            discMrp: toNum(r.discountPercent),
            discBatch: toNum(r.discountPercentOnBatch)
        }));

        const totalSale = normalized.reduce((s, x) => s + x.sale, 0);
        const totalPurchase = normalized.reduce((s, x) => s + x.purchase, 0);
        const totalPL = normalized.reduce((s, x) => s + x.profitLoss, 0);

        document.getElementById("scKpiSale").textContent = `₹${totalSale.toFixed(2)}`;
        document.getElementById("scKpiPurchase").textContent = `₹${totalPurchase.toFixed(2)}`;
        const plEl = document.getElementById("scKpiPL");
        plEl.textContent = `${totalPL < 0 ? "-" : ""}₹${Math.abs(totalPL).toFixed(2)}`;
        plEl.className = `sc-kpi-value ${totalPL < 0 ? "sc-kpi-loss" : "sc-kpi-profit"}`;
        document.getElementById("scKpiCategories").textContent = String(normalized.length);

        const plotRows = [...normalized].sort((a, b) => b.sale - a.sale).slice(0, 12);
        const isMarginMode = scChartMode === "percent";
        if (subtitle) {
            subtitle.textContent = isMarginMode
                ? `${normalized.length} category(ies) — showing Profit & Discount (%) for top ${plotRows.length}`
                : `${normalized.length} category(ies) — showing Sale & Profit/Loss for top ${plotRows.length}`;
        }
        canvas.style.minWidth = `${Math.max(680, plotRows.length * 120)}px`;
        if (typeof Chart === "undefined") return;

        const datasets = isMarginMode
            ? [
                { label: "Profit (%)", data: plotRows.map((x) => x.profitPct), backgroundColor: "#f59e0b", yAxisID: "yPct" },
                { label: "Discount (%) On MRP", data: plotRows.map((x) => x.discMrp), backgroundColor: "#ec4899", yAxisID: "yPct" },
                { label: "Discount (%) On Batch", data: plotRows.map((x) => x.discBatch), backgroundColor: "#fb7185", yAxisID: "yPct" }
            ]
            : [
                { label: "Sale Amt (₹)", data: plotRows.map((x) => x.sale), backgroundColor: "#2563eb", yAxisID: "yAmt" },
                { label: "Profit / Loss (₹)", data: plotRows.map((x) => x.profitLoss), backgroundColor: plotRows.map((x) => (x.profitLoss >= 0 ? "#16a34a" : "#dc2626")), yAxisID: "yAmt" }
            ];

        if (scChart) scChart.destroy();
        scChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.categoryName), datasets },
            options: {
                responsive: true, maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: { title: { display: true, text: "Category" } },
                    yAmt: { display: !isMarginMode, position: "left", beginAtZero: true },
                    yPct: { display: isMarginMode, position: "right", beginAtZero: true, suggestedMax: 100, grid: { drawOnChartArea: isMarginMode } }
                }
            }
        });
    }

    async function searchSales() {
        if (!validateDropdownFilters()) return;
        expandedBatchesByCategory.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        mainBody.innerHTML = `<tr><td colspan="4" class="sc-empty">Loading...</td></tr>`;
        showCommonWaiting("Searching category sale records...");
        try {
            const qs = buildFilterParams();
            const res = await fetch(qs.toString() ? `/api/sale/category/search?${qs.toString()}` : "/api/sale/category/search", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            const payload = res.ok ? await res.json() : {};
            const safeRows = unwrapRows(payload);
            renderMainTable(safeRows);
            renderCategoryGraph(safeRows);
            await handlePayloadNotice(payload, "Search Notice");
        } catch (err) {
            console.error("Category sale search failed:", err);
            renderMainTableFooter([]);
            mainBody.innerHTML = `<tr><td colspan="4" class="sc-empty">Failed to load sale data.</td></tr>`;
            renderCategoryGraph([]);
            hideCommonWaiting();
            await showPopupAlert("Unable to load category sale report right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    async function handleSaleClick(link) {
        const categoryId = link.dataset.categoryId || "";
        const categoryName = link.dataset.categoryName || "";
        if (!categoryId) return;

        let rows = [];
        let noticePayload = null;
        let requestFailed = false;

        showCommonWaiting("Loading bill details...");
        try {
            const qs = buildFilterParams();
            qs.delete("categoryId");
            const res = await fetch(`/api/sale/category/${encodeURIComponent(categoryId)}/bills${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            if (!res.ok) requestFailed = true;
            else {
                const data = await res.json().catch(() => ({}));
                rows = unwrapRows(data);
                if (data && !Array.isArray(data) && data.notice) noticePayload = data;
            }
        } catch (err) {
            console.error("Failed to fetch category bills:", err);
            requestFailed = true;
            noticePayload = { notice: "Unable to load bill details right now.", alertType: "info" };
        } finally {
            hideCommonWaiting();
        }

        if (!rows.length) {
            if (noticePayload) await handlePayloadNotice(noticePayload, "Bill Notice");
            else await showPopupAlert(requestFailed ? "Bill details endpoint is not available." : "No bill records found.", "info", "Bill Details");
            return;
        }

        if (typeof common.removeOverlay === "function") common.removeOverlay("scSaleBillModal");
        else document.getElementById("scSaleBillModal")?.remove();

        const billCache = new Map();
        const totalSale = rows.reduce((s, r) => s + toNum(r.saleAmount), 0);
        const rowsHtml = rows.map((r, i) => {
            const billNo = String(r.billNo ?? (i + 1)).trim();
            const rowUser = r.username ?? "-";
            const rowProduct = r.productName ?? "-";
            const imgSrc = resolveBillImageSrc(r);
            const key = String(i);
            billCache.set(key, { billNo, username: rowUser, productName: rowProduct, imgSrc });
            return `
                <tr>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
                        <a href="javascript:void(0)" class="sc-bill-link" data-bill-key="${escapeHtml(key)}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(billNo)}</a>
                    </td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(rowUser)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(rowProduct)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.saleAmount).toFixed(2)}</td>
                </tr>`;
        }).join("");

        const backdrop = document.createElement("div");
        backdrop.id = "scSaleBillModal";
        backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;";
        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 18px 40px rgba(0,0,0,0.3);max-height:88vh;display:flex;flex-direction:column;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:18px;font-weight:700;">Bills — ${escapeHtml(categoryName)}</h3>
                    <button type="button" id="scBillCloseTop" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
                </div>
                <div style="overflow:auto;border:1px solid #cbd5e1;border-radius:8px;">
                    <table style="width:100%;border-collapse:collapse;font-size:13px;">
                        <thead style="background:#0f172a;color:#fff;position:sticky;top:0;">
                            <tr>
                                <th style="padding:9px;text-align:left;">Bill No</th>
                                <th style="padding:9px;text-align:left;">Username</th>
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
                    <button type="button" id="scBillCloseBottom" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        const close = () => backdrop.remove();
        backdrop.querySelector("#scBillCloseTop")?.addEventListener("click", close);
        backdrop.querySelector("#scBillCloseBottom")?.addEventListener("click", close);
        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
        backdrop.querySelector("tbody")?.addEventListener("click", (e) => {
            const billLink = e.target.closest(".sc-bill-link");
            if (!billLink) return;
            const meta = billCache.get(billLink.dataset.billKey || "");
            if (meta) {
                openBillImagePrintModal({
                    modalId: "scBillImageModal",
                    billNo: meta.billNo, username: meta.username, productName: meta.productName, imgSrc: meta.imgSrc
                });
            }
        });
    }

    async function toggleBatchSubTable(btn) {
        const categoryId = btn.dataset.categoryId;
        const parentRow = btn.closest("tr");
        if (!categoryId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("sc-sub-row")) {
            existingSub.remove();
            expandedBatchesByCategory.delete(categoryId);
            btn.classList.remove("open");
            btn.textContent = ">";
            return;
        }

        btn.classList.add("open");
        btn.textContent = "v";
        const subRow = document.createElement("tr");
        subRow.className = "sc-sub-row";
        subRow.innerHTML = `<td colspan="4">Loading batch details...</td>`;
        parentRow.insertAdjacentElement("afterend", subRow);

        showCommonWaiting("Loading batch details...");
        try {
            const qs = buildFilterParams();
            qs.delete("categoryId");
            const res = await fetch(`/api/sale/category/${encodeURIComponent(categoryId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : {};
            const batches = unwrapRows(payload);
            if (!batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this category.</td>`;
                await handlePayloadNotice(payload, "Batch Notice");
                return;
            }
            expandedBatchesByCategory.set(categoryId, batches);
            subRow.innerHTML = buildBatchSubTableHtml(batches, categoryId);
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

    async function openBatchProductPopup(batchId, categoryId) {
        if (!batchId) return;
        activeModalBatchId = batchId;
        modalProductsCache = [];
        modalTitle.textContent = `Product Details — ${batchId}`;
        renderModalTableFooter([]);
        if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
        modalBody.innerHTML = `<tr><td colspan="14" class="sc-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        showCommonWaiting("Loading " + batchId + " details...");
        try {
            const qs = buildFilterParams();
            qs.delete("categoryId");
            if (categoryId) qs.set("categoryId", categoryId);
            const url = `/api/sale/category/${encodeURIComponent(batchId)}/qrcode${qs.toString() ? "?" + qs.toString() : ""}`;
            const res = await fetch(url, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : [];
            const products = unwrapRows(payload);
            renderModalProductsTable(products);
            await handlePayloadNotice(payload, "Product Notice");
        } catch (err) {
            console.error("Failed to load popup products:", err);
            renderModalTableFooter([]);
            if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
            modalBody.innerHTML = `<tr><td colspan="14" class="sc-empty">Failed to load product details.</td></tr>`;
            hideCommonWaiting();
            await showPopupAlert("Unable to load product details right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    dateEl?.addEventListener("change", syncCustomDateVisibility);
    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        dd.category?.setValues([], true);
        cascadeFromCategory();
        Object.keys(ddContainers).forEach(clearDropdownTagState);
        setTagAttr(document.getElementById(ddContainers.category), "data-options", dropdownIndex?.Category || []);
        if (dateEl) dateEl.value = "";
        if (dateFromEl) dateFromEl.value = "";
        if (dateToEl) dateToEl.value = "";
        syncCustomDateVisibility();
        if (statusEl) statusEl.value = "";
        syncDateAndStatusState();
        scChartMode = "amount";
        syncModeButtons();
        expandedBatchesByCategory.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        if (mainTableCtrl) mainTableCtrl.setRows([]);
        else mainBody.innerHTML = `<tr><td colspan="4" class="sc-empty">Select filters and click Search.</td></tr>`;
        renderCategoryGraph([]);
    });

    document.querySelectorAll(".sc-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            scChartMode = btn.dataset.mode === "percent" ? "percent" : "amount";
            syncModeButtons();
            renderCategoryGraph(lastSearchRows);
        });
    });

    mainBody?.addEventListener("click", (e) => {
        const saleLink = e.target.closest(".sc-sale-link");
        if (saleLink) { handleSaleClick(saleLink); return; }
        const expBtn = e.target.closest(".sc-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".sc-batch-link");
        if (batchLink) {
            const subRow = batchLink.closest(".sc-sub-row");
            const parentCategoryId = subRow?.previousElementSibling?.dataset?.categoryId || "";
            openBatchProductPopup(
                batchLink.dataset.batchId || "",
                batchLink.dataset.categoryId || parentCategoryId
            );
        }
    });

    modalBody?.addEventListener("click", (e) => {
        const thumb = e.target.closest(".sc-qr-thumb");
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
