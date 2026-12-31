(() => {
    const dateEl = document.getElementById("slDate");
    const customDateRangeEl = document.getElementById("slCustomDateRange");
    const dateFromEl = document.getElementById("slDateFrom");
    const dateToEl = document.getElementById("slDateTo");
    const statusEl = document.getElementById("slStatus");

    const searchBtn = document.getElementById("slSearchBtn");
    const resetBtn = document.getElementById("slResetBtn");
    const loadHint = document.getElementById("slLoadHint");
    const mainBody = document.getElementById("slMainBody");
    const mainTable = mainBody?.closest("table") || document.getElementById("slMainTable");
    const mainFoot = document.getElementById("slMainFoot");
    const pagerEl = document.getElementById("slPagination");

    const modal = document.getElementById("slProductModal");
    const modalTitle = document.getElementById("slModalTitle");
    const modalTable = document.getElementById("slModalTable");
    const modalBody = document.getElementById("slModalBody");
    const modalFoot = document.getElementById("slModalFoot");
    const modalPagerEl = document.getElementById("slModalPagination");
    const closeModalBtn = document.getElementById("slCloseModalBtn");
    const printBatchQrBtn = document.getElementById("slPrintBatchQrBtn");

    const singleQrModal = document.getElementById("slSingleQrModal");
    const singleQrTitle = document.getElementById("slSingleQrTitle");
    const singleQrImg = document.getElementById("slSingleQrImg");
    const singleQrMeta = document.getElementById("slSingleQrMeta");
    const printSingleQrBtn = document.getElementById("slPrintSingleQrBtn");
    const closeSingleQrBtn = document.getElementById("slCloseSingleQrBtn");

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
    let dropdownTree = { Location: {} };
    let dropdownIndex = null;
    let slChart = null;
    let slChartMode = "amount";
    let lastSearchRows = [];
    let mainTableCtrl = null;
    let modalTableCtrl = null;
    let activeModalBatchId = "";
    let modalProductsCache = [];
    let activeSingleQrItem = null;
    const expandedBatchesByLocation = new Map();

    const ddContainers = {
        location: "slLocationDd",
        product: "slProductDd",
        supplier: "slSupplierDd",
        username: "slUsernameDd",
        category: "slCategoryDd",
        brand: "slBrandDd"
    };

    const ddAttrs = {
        location: ["data-options", "data-location-product"],
        product: ["data-options", "data-product-supplier"],
        supplier: ["data-options", "data-supplier-username"],
        username: ["data-options", "data-username-category"],
        category: ["data-options", "data-category-brand"],
        brand: ["data-options"]
    };

    const dd = {
        location: null,
        product: null,
        supplier: null,
        username: null,
        category: null,
        brand: null
    };

    const showCommonWaiting = (text = "Please wait...") => {
        if (typeof common.showWaitingCircle === "function") common.showWaitingCircle(text);
    };

    const hideCommonWaiting = () => {
        if (typeof common.hideWaitingCircle === "function") common.hideWaitingCircle();
    };

    function syncModeButtons() {
        document.querySelectorAll(".sl-mode-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === slChartMode);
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
            { key: "location", label: "1. Location" },
            { key: "product", label: "2. Product" },
            { key: "supplier", label: "3. Supplier" },
            { key: "username", label: "4. Username" },
            { key: "category", label: "5. Category" },
            { key: "brand", label: "6. Brand" }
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
        const hasBrand = (dd.brand?.getValues?.() ?? []).length > 0;
        const applySelectState = (el, isResetDate = false) => {
            if (!el) return;
            el.disabled = !hasBrand;
            el.style.opacity = hasBrand ? "1" : "0.6";
            el.style.pointerEvents = hasBrand ? "auto" : "none";
            el.style.backgroundColor = hasBrand ? "#ffffff" : "#f8fafc";
            el.style.borderColor = "#cbd5e1";
            el.style.color = hasBrand ? "#0f172a" : "#64748b";
            if (!hasBrand) {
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

    function extractLocationTree(payload) {
        if (!payload || typeof payload !== "object") return { Location: {} };
        if (payload.Location && typeof payload.Location === "object") return payload;
        if (payload.rows && typeof payload.rows === "object" && !Array.isArray(payload.rows) && payload.rows.Location) {
            return payload.rows;
        }
        if (payload.data?.Location && typeof payload.data.Location === "object") return payload.data;
        if (payload.data?.rows?.Location && typeof payload.data.rows.Location === "object") return payload.data.rows;
        return { Location: {} };
    }

    function buildDropdownIndexFromTree(payload) {
        const locationTree = payload?.Location && typeof payload.Location === "object" ? payload.Location : {};
        const locationSet = new Set();
        const l2p = new Map(), p2s = new Map(), s2u = new Map(), u2c = new Map(), c2b = new Map();
        const lpSet = new Map(), lpsSet = new Map(), lpsuSet = new Map(), lpsucSet = new Map();
        const ids = {
            location: new Map(), product: new Map(), supplier: new Map(),
            username: new Map(), category: new Map(), brand: new Map()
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

        for (const [locationName, lNode] of Object.entries(locationTree)) {
            const productsObj = lNode?.children && typeof lNode.children === "object" ? lNode.children : lNode;
            if (!productsObj || typeof productsObj !== "object") continue;
            locationSet.add(locationName);
            saveId(ids.location, locationName, lNode);

            for (const [productName, pNode] of Object.entries(productsObj)) {
                const suppliersObj = pNode?.children && typeof pNode.children === "object" ? pNode.children : pNode;
                if (!suppliersObj || typeof suppliersObj !== "object") continue;
                saveId(ids.product, productName, pNode);
                addEdge(l2p, locationName, productName);

                for (const [supplierName, sNode] of Object.entries(suppliersObj)) {
                    const usersObj = sNode?.children && typeof sNode.children === "object" ? sNode.children : sNode;
                    if (!usersObj || typeof usersObj !== "object") continue;
                    saveId(ids.supplier, supplierName, sNode);
                    addEdge(p2s, productName, supplierName);
                    addEdge(lpSet, `${locationName}\0${productName}`, supplierName);

                    for (const [username, uNode] of Object.entries(usersObj)) {
                        const catsObj = uNode?.children && typeof uNode.children === "object" ? uNode.children : uNode;
                        if (!catsObj || typeof catsObj !== "object") continue;
                        saveId(ids.username, username, uNode);
                        addEdge(s2u, supplierName, username);
                        addEdge(lpsSet, `${locationName}\0${productName}\0${supplierName}`, username);

                        for (const [catName, cNode] of Object.entries(catsObj)) {
                            const brands = Array.isArray(cNode)
                                ? cNode
                                : (Array.isArray(cNode?.brands) ? cNode.brands : []);
                            saveId(ids.category, catName, cNode);
                            addEdge(u2c, username, catName);
                            const lpsuKey = `${locationName}\0${productName}\0${supplierName}\0${username}`;
                            addEdge(lpsuSet, lpsuKey, catName);

                            const lpsucKey = `${lpsuKey}\0${catName}`;
                            for (const item of brands) {
                                const br = typeof item === "string" ? item : item?.label;
                                if (!br) continue;
                                if (item && typeof item === "object") saveId(ids.brand, br, item);
                                addEdge(c2b, catName, br);
                                addEdge(lpsucSet, lpsucKey, br);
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
            Location: Array.from(locationSet),
            ids,
            byLocation: l2p, byProduct: p2s, bySupplier: s2u, byUsername: u2c, byCategory: c2b,
            getProducts: (lList) => collect(l2p, toArr(lList)),
            getSuppliers: (lList, pList) => collect(lpSet, toArr(lList).flatMap((l) => toArr(pList).map((p) => `${l}\0${p}`))),
            getUsers: (lList, pList, sList) => collect(lpsSet, toArr(lList).flatMap((l) => toArr(pList).flatMap((p) => toArr(sList).map((s) => `${l}\0${p}\0${s}`)))),
            getCategories: (lList, pList, sList, uList) => collect(lpsuSet, toArr(lList).flatMap((l) => toArr(pList).flatMap((p) => toArr(sList).flatMap((s) => toArr(uList).map((u) => `${l}\0${p}\0${s}\0${u}`))))),
            getBrands: (lList, pList, sList, uList, cList) => collect(lpsucSet, toArr(lList).flatMap((l) => toArr(pList).flatMap((p) => toArr(sList).flatMap((s) => toArr(uList).flatMap((u) => toArr(cList).map((c) => `${l}\0${p}\0${s}\0${u}\0${c}`))))))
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
            category: "-- Select Category --",
            brand: "-- Select Brand --"
        };
        for (const k of keys) {
            setDropdownEnabled(k, dd[k], false, labels[k]);
            clearDropdownTagState(k);
        }
        syncDateAndStatusState();
    }

    function cascadeFromLocation() {
        const l = dd.location?.getValues() ?? [];
        syncTag("location", "data-location-product", l, dropdownIndex?.byLocation);
        if (!l.length || !dropdownIndex) {
            disableAndClearFrom(["product", "supplier", "username", "category", "brand"]);
            return;
        }
        const products = dropdownIndex.getProducts(l);
        const prev = (dd.product?.getValues() ?? []).filter((p) => products.includes(p));
        setDropdownEnabled("product", dd.product, products.length > 0, "-- Select Product --");
        dd.product.setItems(toOptions(products), prev);
        syncTag("product", "data-product-supplier", products, dropdownIndex.byProduct);
        cascadeFromProduct();
    }

    function cascadeFromProduct() {
        const l = dd.location?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        if (!l.length || !p.length || !dropdownIndex) {
            disableAndClearFrom(["supplier", "username", "category", "brand"]);
            return;
        }
        const suppliers = dropdownIndex.getSuppliers(l, p);
        const prev = (dd.supplier?.getValues() ?? []).filter((s) => suppliers.includes(s));
        setDropdownEnabled("supplier", dd.supplier, suppliers.length > 0, "-- Select Supplier --");
        dd.supplier.setItems(toOptions(suppliers), prev);
        syncTag("supplier", "data-supplier-username", suppliers, dropdownIndex.bySupplier);
        cascadeFromSupplier();
    }

    function cascadeFromSupplier() {
        const l = dd.location?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        if (!l.length || !p.length || !s.length || !dropdownIndex) {
            disableAndClearFrom(["username", "category", "brand"]);
            return;
        }
        const users = dropdownIndex.getUsers(l, p, s);
        const prev = (dd.username?.getValues() ?? []).filter((u) => users.includes(u));
        setDropdownEnabled("username", dd.username, users.length > 0, "-- Select Username --");
        dd.username.setItems(toOptions(users), prev);
        syncTag("username", "data-username-category", users, dropdownIndex.byUsername);
        cascadeFromUsername();
    }

    function cascadeFromUsername() {
        const l = dd.location?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        if (!l.length || !p.length || !s.length || !u.length || !dropdownIndex) {
            disableAndClearFrom(["category", "brand"]);
            return;
        }
        const cats = dropdownIndex.getCategories(l, p, s, u);
        const prev = (dd.category?.getValues() ?? []).filter((c) => cats.includes(c));
        setDropdownEnabled("category", dd.category, cats.length > 0, "-- Select Category --");
        dd.category.setItems(toOptions(cats), prev);
        syncTag("category", "data-category-brand", cats, dropdownIndex.byCategory);
        cascadeFromCategory();
    }

    function cascadeFromCategory() {
        const l = dd.location?.getValues() ?? [];
        const p = dd.product?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        const c = dd.category?.getValues() ?? [];
        if (!l.length || !p.length || !s.length || !u.length || !c.length || !dropdownIndex) {
            disableAndClearFrom(["brand"]);
            return;
        }
        const brands = dropdownIndex.getBrands(l, p, s, u, c);
        const prev = (dd.brand?.getValues() ?? []).filter((b) => brands.includes(b));
        setDropdownEnabled("brand", dd.brand, brands.length > 0, "-- Select Brand --");
        dd.brand.setItems(toOptions(brands), prev);
        syncTag("brand", null, brands, null);
        syncDateAndStatusState();
    }

    function initDropdownInstances() {
        if (!window.CmartDropdown) return;
        const defs = [
            ["location", "slLocation", "-- Select Location --", "Search location...", cascadeFromLocation],
            ["product", "slProduct", "-- Select Product --", "Search product...", cascadeFromProduct],
            ["supplier", "slSupplier", "-- Select Supplier --", "Search supplier...", cascadeFromSupplier],
            ["username", "slUsername", "-- Select Username --", "Search username...", cascadeFromUsername],
            ["category", "slCategory", "-- Select Category --", "Search category...", cascadeFromCategory],
            ["brand", "slBrand", "-- Select Brand --", "Search brand...", () => {
                syncTag("brand", null, dd.brand?.getValues() ?? [], null);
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
            const res = await fetch("/api/sale/location/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            const payload = res.ok ? await res.json() : {};
            dropdownTree = extractLocationTree(payload);
            dropdownIndex = buildDropdownIndexFromTree(dropdownTree);

            Object.keys(ddContainers).forEach(clearDropdownTagState);
            setTagAttr(document.getElementById(ddContainers.location), "data-options", dropdownIndex.Location);
            dd.location?.setItems(toOptions(dropdownIndex.Location), []);
            cascadeFromLocation();
            syncDateAndStatusState();

            if (loadHint) {
                loadHint.textContent = dropdownIndex.Location.length
                    ? `${dropdownIndex.Location.length} locations loaded`
                    : "0 locations loaded";
            }
            await handlePayloadNotice(payload, "Dropdown Notice");
        } catch (err) {
            console.error("Failed to load location sale dropdowns:", err);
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
        const locationIds = selectedIds("location", dd.location?.getValues());
        const productIds = selectedIds("product", dd.product?.getValues());
        const supplierIds = selectedIds("supplier", dd.supplier?.getValues());
        const userIds = selectedIds("username", dd.username?.getValues());
        const categoryIds = selectedIds("category", dd.category?.getValues());
        const brandIds = selectedIds("brand", dd.brand?.getValues());

        if (locationIds.length) qs.set("locationId", locationIds.join(","));
        if (productIds.length) qs.set("productId", productIds.join(","));
        if (supplierIds.length) qs.set("supplierId", supplierIds.join(","));
        if (userIds.length) qs.set("userId", userIds.join(","));
        if (categoryIds.length) qs.set("categoryId", categoryIds.join(","));
        if (brandIds.length) qs.set("brandId", brandIds.join(","));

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
                { type: "distinct", key: "locationName", suffix: "" },
                { type: "sum", key: "sale", prefix: "₹", decimals: 2 },
                { type: "distinct", key: "status", suffix: "" }
            ]
        });
    }

    function buildBatchSubTableHtml(batches, fallbackLocationId = "") {
        if (!Array.isArray(batches) || !batches.length) {
            return `<td colspan="4">No batch records found for this location.</td>`;
        }
        const bodyHtml = batches.map((b) => {
            const lid = b.locationId ?? b.location_id ?? fallbackLocationId ?? "";
            return `
            <tr>
                <td><a href="javascript:void(0)" class="sl-batch-link" data-batch-id="${escapeHtml(b.batchId)}" data-location-id="${escapeHtml(lid)}">${escapeHtml(b.batchId)}</a></td>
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
                <table class="sl-sub-table">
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
                const lid = String(r.locationId ?? "");
                const active = String(r.status).toLowerCase() === "active";
                const isExpanded = expandedBatchesByLocation.has(lid);

                const frag = document.createDocumentFragment();
                const tr = document.createElement("tr");
                tr.dataset.locationId = lid;
                tr.innerHTML = `
                    <td style="text-align:center;">
                        <button type="button" class="sl-expand-btn ${isExpanded ? "open" : ""}" data-location-id="${escapeHtml(lid)}" title="Show batches">${isExpanded ? "v" : "&gt;"}</button>
                    </td>
                    <td>${escapeHtml(r.locationName)}</td>
                    <td>
                        <a href="javascript:void(0)" class="sl-sale-link"
                           data-location-id="${escapeHtml(lid)}"
                           data-location-name="${escapeHtml(r.locationName)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="sl-badge ${active ? "sl-badge-active" : "sl-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                `;
                frag.appendChild(tr);

                if (isExpanded) {
                    const subRow = document.createElement("tr");
                    subRow.className = "sl-sub-row";
                    subRow.innerHTML = buildBatchSubTableHtml(expandedBatchesByLocation.get(lid), lid);
                    frag.appendChild(subRow);
                }
                return frag;
            };

            if (!mainTableCtrl) {
                mainTableCtrl = common.attachTableSortAndPagination({
                    table: mainTable, tbody: mainBody, pagerEl, rows: list, renderRow,
                    emptyHtml: `<tr><td colspan="4" class="sl-empty">No location sale records found.</td></tr>`,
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
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="sl-qr-thumb" data-idx="${idx}" style="cursor:pointer;" title="Click to preview & print QR" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
                    emptyHtml: `<tr><td colspan="14" class="sl-empty">No products found for this batch.</td></tr>`,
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

    function renderLocationGraph(rows) {
        const card = document.getElementById("slChartCard");
        const canvas = document.getElementById("slSaleChart");
        const subtitle = document.getElementById("slChartSubtitle");
        if (!card || !canvas) return;

        const list = Array.isArray(rows) ? rows : [];
        lastSearchRows = list;
        if (!list.length) {
            card.style.display = "none";
            if (slChart) { slChart.destroy(); slChart = null; }
            return;
        }
        card.style.display = "block";

        const normalized = list.map((r) => ({
            locationName: String(r.locationName ?? "-"),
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

        document.getElementById("slKpiSale").textContent = `₹${totalSale.toFixed(2)}`;
        document.getElementById("slKpiPurchase").textContent = `₹${totalPurchase.toFixed(2)}`;
        const plEl = document.getElementById("slKpiPL");
        plEl.textContent = `${totalPL < 0 ? "-" : ""}₹${Math.abs(totalPL).toFixed(2)}`;
        plEl.className = `sl-kpi-value ${totalPL < 0 ? "sl-kpi-loss" : "sl-kpi-profit"}`;
        document.getElementById("slKpiLocations").textContent = String(normalized.length);

        const plotRows = [...normalized].sort((a, b) => b.sale - a.sale).slice(0, 12);
        const isMarginMode = slChartMode === "percent";
        if (subtitle) {
            subtitle.textContent = isMarginMode
                ? `${normalized.length} location(s) — showing Profit & Discount (%) for top ${plotRows.length}`
                : `${normalized.length} location(s) — showing Sale & Profit/Loss for top ${plotRows.length}`;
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

        if (slChart) slChart.destroy();
        slChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.locationName), datasets },
            options: {
                responsive: true, maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: { title: { display: true, text: "Location" } },
                    yAmt: { display: !isMarginMode, position: "left", beginAtZero: true },
                    yPct: { display: isMarginMode, position: "right", beginAtZero: true, suggestedMax: 100, grid: { drawOnChartArea: isMarginMode } }
                }
            }
        });
    }

    async function searchSales() {
        if (!validateDropdownFilters()) return;
        expandedBatchesByLocation.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        mainBody.innerHTML = `<tr><td colspan="4" class="sl-empty">Loading...</td></tr>`;
        showCommonWaiting("Searching location sale records...");
        try {
            const qs = buildFilterParams();
            const res = await fetch(qs.toString() ? `/api/sale/location/search?${qs.toString()}` : "/api/sale/location/search", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            const payload = res.ok ? await res.json() : {};
            const safeRows = unwrapRows(payload);
            renderMainTable(safeRows);
            renderLocationGraph(safeRows);
            await handlePayloadNotice(payload, "Search Notice");
        } catch (err) {
            console.error("Location sale search failed:", err);
            renderMainTableFooter([]);
            mainBody.innerHTML = `<tr><td colspan="4" class="sl-empty">Failed to load sale data.</td></tr>`;
            renderLocationGraph([]);
            hideCommonWaiting();
            await showPopupAlert("Unable to load location sale report right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    async function handleSaleClick(link) {
        const locationId = link.dataset.locationId || "";
        const locationName = link.dataset.locationName || "";
        if (!locationId) return;

        let rows = [];
        let noticePayload = null;
        let requestFailed = false;

        showCommonWaiting("Loading bill details...");
        try {
            const qs = buildFilterParams();
            qs.delete("locationId");
            const res = await fetch(`/api/sale/location/${encodeURIComponent(locationId)}/bills${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            if (!res.ok) requestFailed = true;
            else {
                const data = await res.json().catch(() => ({}));
                rows = unwrapRows(data);
                if (data && !Array.isArray(data) && data.notice) noticePayload = data;
            }
        } catch (err) {
            console.error("Failed to fetch location bills:", err);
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

        if (typeof common.removeOverlay === "function") common.removeOverlay("slSaleBillModal");
        else document.getElementById("slSaleBillModal")?.remove();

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
                        <a href="javascript:void(0)" class="sl-bill-link" data-bill-key="${escapeHtml(key)}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(billNo)}</a>
                    </td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(rowUser)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(rowProduct)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.saleAmount).toFixed(2)}</td>
                </tr>`;
        }).join("");

        const backdrop = document.createElement("div");
        backdrop.id = "slSaleBillModal";
        backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;";
        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 18px 40px rgba(0,0,0,0.3);max-height:88vh;display:flex;flex-direction:column;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:18px;font-weight:700;">Bills — ${escapeHtml(locationName)}</h3>
                    <button type="button" id="slBillCloseTop" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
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
                    <button type="button" id="slBillCloseBottom" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        const close = () => backdrop.remove();
        backdrop.querySelector("#slBillCloseTop")?.addEventListener("click", close);
        backdrop.querySelector("#slBillCloseBottom")?.addEventListener("click", close);
        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
        backdrop.querySelector("tbody")?.addEventListener("click", (e) => {
            const billLink = e.target.closest(".sl-bill-link");
            if (!billLink) return;
            const meta = billCache.get(billLink.dataset.billKey || "");
            if (meta) {
                openBillImagePrintModal({
                    modalId: "slBillImageModal",
                    billNo: meta.billNo, username: meta.username, productName: meta.productName, imgSrc: meta.imgSrc
                });
            }
        });
    }

    async function toggleBatchSubTable(btn) {
        const locationId = btn.dataset.locationId;
        const parentRow = btn.closest("tr");
        if (!locationId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("sl-sub-row")) {
            existingSub.remove();
            expandedBatchesByLocation.delete(locationId);
            btn.classList.remove("open");
            btn.textContent = ">";
            return;
        }

        btn.classList.add("open");
        btn.textContent = "v";
        const subRow = document.createElement("tr");
        subRow.className = "sl-sub-row";
        subRow.innerHTML = `<td colspan="4">Loading batch details...</td>`;
        parentRow.insertAdjacentElement("afterend", subRow);

        showCommonWaiting("Loading batch details...");
        try {
            const qs = buildFilterParams();
            qs.delete("locationId");
            const res = await fetch(`/api/sale/location/${encodeURIComponent(locationId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : {};
            const batches = unwrapRows(payload);
            if (!batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this location.</td>`;
                await handlePayloadNotice(payload, "Batch Notice");
                return;
            }
            expandedBatchesByLocation.set(locationId, batches);
            subRow.innerHTML = buildBatchSubTableHtml(batches, locationId);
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

    async function openBatchProductPopup(batchId, locationId) {
        if (!batchId) return;
        activeModalBatchId = batchId;
        modalProductsCache = [];
        modalTitle.textContent = `Product Details — ${batchId}`;
        renderModalTableFooter([]);
        if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
        modalBody.innerHTML = `<tr><td colspan="14" class="sl-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        showCommonWaiting("Loading " + batchId + " details...");
        try {
            const qs = buildFilterParams();
            qs.delete("locationId");
            if (locationId) qs.set("locationId", locationId);
            const url = `/api/sale/location/${encodeURIComponent(batchId)}/qrcode${qs.toString() ? "?" + qs.toString() : ""}`;
            const res = await fetch(url, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : [];
            const products = unwrapRows(payload);
            renderModalProductsTable(products);
            await handlePayloadNotice(payload, "Product Notice");
        } catch (err) {
            console.error("Failed to load popup products:", err);
            renderModalTableFooter([]);
            if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
            modalBody.innerHTML = `<tr><td colspan="14" class="sl-empty">Failed to load product details.</td></tr>`;
            hideCommonWaiting();
            await showPopupAlert("Unable to load product details right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    dateEl?.addEventListener("change", syncCustomDateVisibility);
    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        dd.location?.setValues([], true);
        cascadeFromLocation();
        Object.keys(ddContainers).forEach(clearDropdownTagState);
        setTagAttr(document.getElementById(ddContainers.location), "data-options", dropdownIndex?.Location || []);
        if (dateEl) dateEl.value = "";
        if (dateFromEl) dateFromEl.value = "";
        if (dateToEl) dateToEl.value = "";
        syncCustomDateVisibility();
        if (statusEl) statusEl.value = "";
        syncDateAndStatusState();
        slChartMode = "amount";
        syncModeButtons();
        expandedBatchesByLocation.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        if (mainTableCtrl) mainTableCtrl.setRows([]);
        else mainBody.innerHTML = `<tr><td colspan="4" class="sl-empty">Select filters and click Search.</td></tr>`;
        renderLocationGraph([]);
    });

    document.querySelectorAll(".sl-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            slChartMode = btn.dataset.mode === "percent" ? "percent" : "amount";
            syncModeButtons();
            renderLocationGraph(lastSearchRows);
        });
    });

    mainBody?.addEventListener("click", (e) => {
        const saleLink = e.target.closest(".sl-sale-link");
        if (saleLink) { handleSaleClick(saleLink); return; }
        const expBtn = e.target.closest(".sl-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".sl-batch-link");
        if (batchLink) {
            const subRow = batchLink.closest(".sl-sub-row");
            const parentLocationId = subRow?.previousElementSibling?.dataset?.locationId || "";
            openBatchProductPopup(
                batchLink.dataset.batchId || "",
                batchLink.dataset.locationId || parentLocationId
            );
        }
    });

    modalBody?.addEventListener("click", (e) => {
        const thumb = e.target.closest(".sl-qr-thumb");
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
