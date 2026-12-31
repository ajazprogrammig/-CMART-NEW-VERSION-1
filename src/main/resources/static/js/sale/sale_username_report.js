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
    let dropdownTree = { Username: {} };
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

    const ddAttrs = {
        username: ["data-options", "data-username-product"],
        product: ["data-options", "data-product-supplier"],
        supplier: ["data-options", "data-supplier-category"],
        category: ["data-options", "data-category-brand"],
        brand: ["data-options", "data-brand-location"],
        location: ["data-options"]
    };

    const dd = {
        username: null,
        product: null,
        supplier: null,
        category: null,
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
        if (typeof common.myalert === "function") {
            return common.myalert({ title, message, type });
        }
        window.alert(message);
        return Promise.resolve();
    }

    function validateDropdownFilters() {
        const checks = [
            { key: "username", label: "1. Username" },
            { key: "product", label: "2. Product" },
            { key: "supplier", label: "3. Supplier" },
            { key: "category", label: "4. Category" },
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

        if (!statusEl?.value?.trim()) {
            missing.push("8. Status");
        }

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

    function extractUsernameTree(payload) {
        if (!payload || typeof payload !== "object") return { Username: {} };
        if (payload.Username && typeof payload.Username === "object") return payload;
        if (payload.rows && typeof payload.rows === "object" && !Array.isArray(payload.rows) && payload.rows.Username) {
            return payload.rows;
        }
        if (payload.data?.Username && typeof payload.data.Username === "object") return payload.data;
        if (payload.data?.rows?.Username && typeof payload.data.rows.Username === "object") return payload.data.rows;
        if (payload.dropdownTree?.Username && typeof payload.dropdownTree.Username === "object") return payload.dropdownTree;
        if (payload.result?.Username && typeof payload.result.Username === "object") return payload.result;
        return { Username: {} };
    }

    function buildDropdownIndexFromTree(payload) {
        const userTree = payload?.Username && typeof payload.Username === "object" ? payload.Username : {};
        const usernameSet = new Set();
        const u2p = new Map();
        const p2s = new Map();
        const s2c = new Map();
        const c2b = new Map();
        const b2l = new Map();

        const upSet = new Map();
        const upsSet = new Map();
        const upscSet = new Map();
        const upscbSet = new Map();

        const ids = {
            username: new Map(),
            product: new Map(),
            supplier: new Map(),
            category: new Map(),
            brand: new Map(),
            location: new Map()
        };

        const addEdge = (map, key, val) => {
            let bucket = map.get(key);
            if (!bucket) {
                bucket = new Set();
                map.set(key, bucket);
            }
            bucket.add(val);
        };

        const saveId = (levelMap, label, node) => {
            const rawId = node && typeof node === "object" ? node.id : null;
            if (rawId != null && Number(rawId) > 0) levelMap.set(label, Number(rawId));
        };

        for (const [username, uNode] of Object.entries(userTree)) {
            const productsObj = uNode?.children && typeof uNode.children === "object" ? uNode.children : uNode;
            if (!productsObj || typeof productsObj !== "object") continue;
            usernameSet.add(username);
            saveId(ids.username, username, uNode);

            for (const [productName, pNode] of Object.entries(productsObj)) {
                const suppliersObj = pNode?.children && typeof pNode.children === "object" ? pNode.children : pNode;
                if (!suppliersObj || typeof suppliersObj !== "object") continue;
                saveId(ids.product, productName, pNode);
                addEdge(u2p, username, productName);

                for (const [supplierName, sNode] of Object.entries(suppliersObj)) {
                    const categoriesObj = sNode?.children && typeof sNode.children === "object" ? sNode.children : sNode;
                    if (!categoriesObj || typeof categoriesObj !== "object") continue;
                    saveId(ids.supplier, supplierName, sNode);
                    addEdge(p2s, productName, supplierName);
                    addEdge(upSet, `${username}\0${productName}`, supplierName);

                    for (const [categoryName, cNode] of Object.entries(categoriesObj)) {
                        const brandsObj = cNode?.children && typeof cNode.children === "object" ? cNode.children : cNode;
                        if (!brandsObj || typeof brandsObj !== "object") continue;
                        saveId(ids.category, categoryName, cNode);
                        addEdge(s2c, supplierName, categoryName);
                        addEdge(upsSet, `${username}\0${productName}\0${supplierName}`, categoryName);

                        for (const [brandName, bNode] of Object.entries(brandsObj)) {
                            const locations = Array.isArray(bNode)
                                ? bNode
                                : (Array.isArray(bNode?.children) ? bNode.children : (Array.isArray(bNode?.locations) ? bNode.locations : []));
                            saveId(ids.brand, brandName, bNode);
                            addEdge(c2b, categoryName, brandName);
                            const upscKey = `${username}\0${productName}\0${supplierName}\0${categoryName}`;
                            addEdge(upscSet, upscKey, brandName);

                            const upscbKey = `${upscKey}\0${brandName}`;
                            for (const item of locations) {
                                const loc = typeof item === "string" ? item : item?.label;
                                if (!loc) continue;
                                if (item && typeof item === "object") saveId(ids.location, loc, item);
                                addEdge(b2l, brandName, loc);
                                addEdge(upscbSet, upscbKey, loc);
                            }
                        }
                    }
                }
            }
        }

        const toArr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
        const collect = (map, prefixes) => {
            const out = new Set();
            for (const prefix of prefixes) {
                for (const item of map.get(prefix) ?? []) out.add(item);
            }
            return Array.from(out);
        };

        return {
            Username: Array.from(usernameSet),
            ids,
            byUsername: u2p,
            byProduct: p2s,
            bySupplier: s2c,
            byCategory: c2b,
            byBrand: b2l,
            getProducts: (uList) => collect(u2p, toArr(uList)),
            getSuppliers: (uList, pList) => collect(upSet, toArr(uList).flatMap((u) => toArr(pList).map((p) => `${u}\0${p}`))),
            getCategories: (uList, pList, sList) => collect(upsSet, toArr(uList).flatMap((u) => toArr(pList).flatMap((p) => toArr(sList).map((s) => `${u}\0${p}\0${s}`)))),
            getBrands: (uList, pList, sList, cList) => collect(upscSet, toArr(uList).flatMap((u) => toArr(pList).flatMap((p) => toArr(sList).flatMap((s) => toArr(cList).map((c) => `${u}\0${p}\0${s}\0${c}`))))),
            getLocations: (uList, pList, sList, cList, bList) => collect(upscbSet, toArr(uList).flatMap((u) => toArr(pList).flatMap((p) => toArr(sList).flatMap((s) => toArr(cList).flatMap((c) => toArr(bList).map((b) => `${u}\0${p}\0${s}\0${c}\0${b}`))))))
        };
    }

    function buildDropdownIndexFromRows(rows) {
        const ids = {
            username: new Map(),
            product: new Map(),
            supplier: new Map(),
            category: new Map(),
            brand: new Map(),
            location: new Map()
        };
        const users = new Set();
        const u2p = new Map();
        const p2s = new Map();
        const s2c = new Map();
        const c2b = new Map();
        const b2l = new Map();

        const addEdge = (map, key, val) => {
            if (!key || !val) return;
            let set = map.get(key);
            if (!set) { set = new Set(); map.set(key, set); }
            set.add(val);
        };

        for (const r of rows) {
            const uLabel = String(r.username ?? "").trim();
            const pLabel = String(r.productName ?? "").trim();
            const sLabel = String(r.supplierName ?? "").trim();
            const cLabel = String(r.categoryName ?? "").trim();
            const bLabel = String(r.brandName ?? "").trim();
            const lLabel = String(r.locationLabel ?? "").trim();

            if (uLabel) { users.add(uLabel); if (Number(r.userId) > 0) ids.username.set(uLabel, Number(r.userId)); }
            if (pLabel && Number(r.productId) > 0) ids.product.set(pLabel, Number(r.productId));
            if (sLabel && Number(r.supplierId) > 0) ids.supplier.set(sLabel, Number(r.supplierId));
            if (cLabel && Number(r.categoryId) > 0) ids.category.set(cLabel, Number(r.categoryId));
            if (bLabel && Number(r.brandId) > 0) ids.brand.set(bLabel, Number(r.brandId));
            if (lLabel && Number(r.locationId) > 0) ids.location.set(lLabel, Number(r.locationId));

            addEdge(u2p, uLabel, pLabel);
            addEdge(p2s, pLabel, sLabel);
            addEdge(s2c, sLabel, cLabel);
            addEdge(c2b, cLabel, bLabel);
            addEdge(b2l, bLabel, lLabel);
        }

        const collectLabels = (subset, key) => Array.from(
            new Set(subset.map((r) => String(r[key] ?? "").trim()).filter(Boolean))
        );

        return {
            Username: Array.from(users),
            ids,
            byUsername: u2p,
            byProduct: p2s,
            bySupplier: s2c,
            byCategory: c2b,
            byBrand: b2l,
            getProducts: (uList) => !uList.length ? []
                : collectLabels(rows.filter((r) => uList.includes(String(r.username ?? ""))), "productName"),
            getSuppliers: (uList, pList) => (!uList.length || !pList.length) ? []
                : collectLabels(rows.filter((r) => uList.includes(String(r.username ?? "")) && pList.includes(String(r.productName ?? ""))), "supplierName"),
            getCategories: (uList, pList, sList) => (!uList.length || !pList.length || !sList.length) ? []
                : collectLabels(rows.filter((r) => uList.includes(String(r.username ?? "")) && pList.includes(String(r.productName ?? "")) && sList.includes(String(r.supplierName ?? ""))), "categoryName"),
            getBrands: (uList, pList, sList, cList) => (!uList.length || !pList.length || !sList.length || !cList.length) ? []
                : collectLabels(rows.filter((r) => uList.includes(String(r.username ?? "")) && pList.includes(String(r.productName ?? "")) && sList.includes(String(r.supplierName ?? "")) && cList.includes(String(r.categoryName ?? ""))), "brandName"),
            getLocations: (uList, pList, sList, cList, bList) => (!uList.length || !pList.length || !sList.length || !cList.length || !bList.length) ? []
                : collectLabels(rows.filter((r) => uList.includes(String(r.username ?? "")) && pList.includes(String(r.productName ?? "")) && sList.includes(String(r.supplierName ?? "")) && cList.includes(String(r.categoryName ?? "")) && bList.includes(String(r.brandName ?? ""))), "locationLabel")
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
        if (!list.length) {
            clearDropdownTagState(key);
            return;
        }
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
            category: "-- Select Category --",
            brand: "-- Select Brand --",
            location: "-- Select Location --"
        };
        for (const k of keys) {
            setDropdownEnabled(k, dd[k], false, labels[k]);
            clearDropdownTagState(k);
        }
        syncDateAndStatusState();
    }

    function cascadeFromUsername() {
        const selectedUsers = dd.username?.getValues() ?? [];
        syncTag("username", "data-username-product", selectedUsers, dropdownIndex?.byUsername);
        if (!selectedUsers.length || !dropdownIndex) {
            disableAndClearFrom(["product", "supplier", "category", "brand", "location"]);
            return;
        }
        const products = dropdownIndex.getProducts(selectedUsers);
        const prevProducts = (dd.product?.getValues() ?? []).filter((p) => products.includes(p));
        setDropdownEnabled("product", dd.product, products.length > 0, "-- Select Product --");
        dd.product.setItems(toOptions(products), prevProducts);
        syncTag("product", "data-product-supplier", products, dropdownIndex.byProduct);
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
        const prev = (dd.supplier?.getValues() ?? []).filter((s) => suppliers.includes(s));
        setDropdownEnabled("supplier", dd.supplier, suppliers.length > 0, "-- Select Supplier --");
        dd.supplier.setItems(toOptions(suppliers), prev);
        syncTag("supplier", "data-supplier-category", suppliers, dropdownIndex.bySupplier);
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
        const prev = (dd.category?.getValues() ?? []).filter((c) => categories.includes(c));
        setDropdownEnabled("category", dd.category, categories.length > 0, "-- Select Category --");
        dd.category.setItems(toOptions(categories), prev);
        syncTag("category", "data-category-brand", categories, dropdownIndex.byCategory);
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
        const prev = (dd.brand?.getValues() ?? []).filter((b) => brands.includes(b));
        setDropdownEnabled("brand", dd.brand, brands.length > 0, "-- Select Brand --");
        dd.brand.setItems(toOptions(brands), prev);
        syncTag("brand", "data-brand-location", brands, dropdownIndex.byBrand);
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
        const prev = (dd.location?.getValues() ?? []).filter((l) => locations.includes(l));
        setDropdownEnabled("location", dd.location, locations.length > 0, "-- Select Location --");
        dd.location.setItems(toOptions(locations), prev);
        syncTag("location", null, locations, null);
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
            ["location", "suLocation", "-- Select Location --", "Search location...", () => {
                syncTag("location", null, dd.location?.getValues() ?? [], null);
                syncDateAndStatusState();
            }]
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
            dropdownTree = extractUsernameTree(payload);
            const hasTreeUsers = dropdownTree && typeof dropdownTree.Username === "object"
                && Object.keys(dropdownTree.Username).length > 0;

            dropdownIndex = hasTreeUsers
                ? buildDropdownIndexFromTree(dropdownTree)
                : buildDropdownIndexFromRows(unwrapRows(payload));

            Object.keys(ddContainers).forEach(clearDropdownTagState);
            setTagAttr(document.getElementById(ddContainers.username), "data-options", dropdownIndex.Username);
            dd.username?.setItems(toOptions(dropdownIndex.Username), []);
            cascadeFromUsername();
            syncDateAndStatusState();

            if (loadHint) {
                loadHint.textContent = dropdownIndex.Username.length
                    ? `${dropdownIndex.Username.length} users loaded`
                    : "0 users loaded";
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

        const { startDate, endDate } = resolveDateRange(dateEl?.value, dateFromEl?.value, dateToEl?.value);
        if (startDate) qs.set("start_date", startDate);
        if (endDate) qs.set("end_date", endDate);
        if (statusEl?.value) qs.set("status", statusEl.value);
        return qs;
    }

    function renderMainTableFooter(rows) {
        if (typeof common.renderTableSummaryFooter !== "function") return;
        common.renderTableSummaryFooter({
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

    function buildBatchSubTableHtml(batches, fallbackUserId = "") {
        if (!Array.isArray(batches) || !batches.length) {
            return `<td colspan="4">No batch records found for this user.</td>`;
        }
        const bodyHtml = batches.map((b) => {
            const uid = b.userId ?? b.user_id ?? fallbackUserId ?? "";
            return `
            <tr>
                <td><a href="javascript:void(0)" class="su-batch-link" data-batch-id="${escapeHtml(b.batchId)}" data-user-id="${escapeHtml(uid)}">${escapeHtml(b.batchId)}</a></td>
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
        allRows = list;
        renderMainTableFooter(list);
        if (!mainTable || !mainBody) return;

        if (typeof common.attachTableSortAndPagination === "function") {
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
                    subRow.innerHTML = buildBatchSubTableHtml(expandedBatchesByUser.get(uid), uid);
                    frag.appendChild(subRow);
                }
                return frag;
            };

            if (!mainTableCtrl) {
                mainTableCtrl = common.attachTableSortAndPagination({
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
        }
    }

    function renderModalTableFooter(rows) {
        if (typeof common.renderTableSummaryFooter !== "function") return;
        common.renderTableSummaryFooter({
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

        if (typeof common.attachTableSortAndPagination === "function") {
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
                modalTableCtrl = common.attachTableSortAndPagination({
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
            purchase: toNum(r.purchaseAmount),
            profitLoss: toNum(r.profitLoss),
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

        if (suChart) suChart.destroy();
        suChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.username), datasets },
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
        if (!validateDropdownFilters()) return;
        expandedBatchesByUser.clear();
        renderMainTableFooter([]);
        if (pagerEl) { pagerEl.innerHTML = ""; pagerEl.style.display = "none"; }
        mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">Loading...</td></tr>`;
        showCommonWaiting("Searching username sale records...");
        try {
            const qs = buildFilterParams();
            const res = await fetch(qs.toString() ? `/api/sale/username/search?${qs.toString()}` : "/api/sale/username/search", { credentials: "same-origin" });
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

    async function handleSaleClick(link) {
        const userId = link.dataset.userId || "";
        const username = link.dataset.username || "";
        if (!userId) return;

        let rows = [];
        let noticePayload = null;
        let requestFailed = false;

        showCommonWaiting("Loading bill details...");
        try {
            const qs = buildFilterParams();
            qs.delete("userId");
            const res = await fetch(`/api/sale/username/${encodeURIComponent(userId)}/bills${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) { window.location.href = "/"; return; }
            if (!res.ok) requestFailed = true;
            else {
                const data = await res.json().catch(() => ({}));
                rows = unwrapRows(data);
                if (data && !Array.isArray(data) && data.notice) noticePayload = data;
            }
        } catch (err) {
            console.error("Failed to fetch username bills:", err);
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

        if (typeof common.removeOverlay === "function") common.removeOverlay("suSaleBillModal");
        else document.getElementById("suSaleBillModal")?.remove();

        const billCache = new Map();
        const totalSale = rows.reduce((s, r) => s + toNum(r.saleAmount), 0);
        const rowsHtml = rows.map((r, i) => {
            const billNo = String(r.billNo ?? (i + 1)).trim();
            const rowUser = r.username ?? username ?? "-";
            const rowProduct = r.productName ?? "-";
            const imgSrc = resolveBillImageSrc(r);
            const key = String(i);
            billCache.set(key, { billNo, username: rowUser, productName: rowProduct, imgSrc });
            return `
                <tr>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
                        <a href="javascript:void(0)" class="su-bill-link" data-bill-key="${escapeHtml(key)}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(billNo)}</a>
                    </td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(rowUser)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(rowProduct)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.saleAmount).toFixed(2)}</td>
                </tr>`;
        }).join("");

        const backdrop = document.createElement("div");
        backdrop.id = "suSaleBillModal";
        backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;";
        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 18px 40px rgba(0,0,0,0.3);max-height:88vh;display:flex;flex-direction:column;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:18px;font-weight:700;">Bills — ${escapeHtml(username)}</h3>
                    <button type="button" id="suBillCloseTop" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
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
                    <button type="button" id="suBillCloseBottom" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        const close = () => backdrop.remove();
        backdrop.querySelector("#suBillCloseTop")?.addEventListener("click", close);
        backdrop.querySelector("#suBillCloseBottom")?.addEventListener("click", close);
        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
        backdrop.querySelector("tbody")?.addEventListener("click", (e) => {
            const billLink = e.target.closest(".su-bill-link");
            if (!billLink) return;
            const meta = billCache.get(billLink.dataset.billKey || "");
            if (meta) {
                openBillImagePrintModal({
                    modalId: "suBillImageModal",
                    billNo: meta.billNo,
                    username: meta.username,
                    productName: meta.productName,
                    imgSrc: meta.imgSrc
                });
            }
        });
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
            const res = await fetch(`/api/sale/username/${encodeURIComponent(userId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : {};
            const batches = unwrapRows(payload);
            if (!batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this user.</td>`;
                await handlePayloadNotice(payload, "Batch Notice");
                return;
            }
            expandedBatchesByUser.set(userId, batches);
            subRow.innerHTML = buildBatchSubTableHtml(batches, userId);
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

    async function openBatchProductPopup(batchId, userId) {
        if (!batchId) return;
        activeModalBatchId = batchId;
        modalProductsCache = [];
        modalTitle.textContent = `Product Details — ${batchId}`;
        renderModalTableFooter([]);
        if (modalPagerEl) { modalPagerEl.innerHTML = ""; modalPagerEl.style.display = "none"; }
        modalBody.innerHTML = `<tr><td colspan="14" class="su-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        showCommonWaiting("Loading " + batchId + " details...");
        try {
            const qs = buildFilterParams();
            qs.delete("userId");
            qs.set("userId", userId);
            const url = `/api/sale/username/${encodeURIComponent(batchId)}/qrcode${qs.toString() ? "?" + qs.toString() : ""}`;
            const res = await fetch(url, { credentials: "same-origin" });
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
        Object.keys(ddContainers).forEach(clearDropdownTagState);
        setTagAttr(document.getElementById(ddContainers.username), "data-options", dropdownIndex?.Username || []);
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
        const saleLink = e.target.closest(".su-sale-link");
        if (saleLink) { handleSaleClick(saleLink); return; }
        const expBtn = e.target.closest(".su-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".su-batch-link");
        if (batchLink) {
            const subRow = batchLink.closest(".su-sub-row");
            const parentUserId = subRow?.previousElementSibling?.dataset?.userId || "";
            openBatchProductPopup(
                batchLink.dataset.batchId || "",
                batchLink.dataset.userId || parentUserId
            );
        }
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