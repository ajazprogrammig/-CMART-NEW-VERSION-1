(() => {
    const dateEl = document.getElementById("spDate");
    const customDateRangeEl = document.getElementById("spCustomDateRange");
    const dateFromEl = document.getElementById("spDateFrom");
    const dateToEl = document.getElementById("spDateTo");
    const statusEl = document.getElementById("spStatus");

    const searchBtn = document.getElementById("spSearchBtn");
    const resetBtn = document.getElementById("spResetBtn");
    const loadHint = document.getElementById("spLoadHint");
    const mainBody = document.getElementById("spMainBody");
    const mainTable = mainBody?.closest("table") || document.getElementById("spMainTable");
    const mainFoot = document.getElementById("spMainFoot");
    const pagerEl = document.getElementById("spPagination");

    const modal = document.getElementById("spProductModal");
    const modalTitle = document.getElementById("spModalTitle");
    const modalTable = document.getElementById("spModalTable");
    const modalBody = document.getElementById("spModalBody");
    const modalFoot = document.getElementById("spModalFoot");
    const modalPagerEl = document.getElementById("spModalPagination");
    const closeModalBtn = document.getElementById("spCloseModalBtn");
    const printBatchQrBtn = document.getElementById("spPrintBatchQrBtn");

    const singleQrModal = document.getElementById("spSingleQrModal");
    const singleQrTitle = document.getElementById("spSingleQrTitle");
    const singleQrImg = document.getElementById("spSingleQrImg");
    const singleQrMeta = document.getElementById("spSingleQrMeta");
    const printSingleQrBtn = document.getElementById("spPrintSingleQrBtn");
    const closeSingleQrBtn = document.getElementById("spCloseSingleQrBtn");

    let allRows = [];
    let dropdownTree = { Product: {} };
    let dropdownIndex = null;
    let pricingChart = null;
    let chartMode = "amount"; // "amount" | "percent"
    let lastSearchRows = [];
    let mainTableCtrl = null;
    let modalTableCtrl = null;
    let activeModalBatchId = "";
    let modalProductsCache = [];
    let activeSingleQrItem = null;
    const expandedBatchesByProduct = new Map();

    const ddContainers = {
        product: "spProductDd",
        username: "spUsernameDd",
        supplier: "spSupplierDd",
        category: "spCategoryDd",
        brand: "spBrandDd",
        location: "spLocationDd"
    };

    const ddAttrs = {
        product: ["data-options", "data-product-username"],
        username: ["data-options", "data-username-supplier"],
        supplier: ["data-options", "data-supplier-categories"],
        category: ["data-options", "data-categories-brand"],
        brand: ["data-options", "data-brand-location"],
        location: ["data-options"]
    };

    const dd = {
        product: null,
        username: null,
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
        const n = Number(String(v ?? 0).replace(/[₹,\s]/g, ""));
        return Number.isFinite(n) ? n : 0;
    };

    const formatLocalDate = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    };

    const toList = (val) => {
        if (Array.isArray(val)) return val;
        if (val instanceof Set) return Array.from(val);
        if (val && typeof val === "object") return Object.keys(val);
        return [];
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
        document.querySelectorAll(".sp-mode-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === chartMode);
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

    function validateDropdownFilters() {
        const checks = [
            { key: "product", label: "1. Product" },
            { key: "username", label: "2. Username" },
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

    function extractProductTree(payload) {
        if (!payload || typeof payload !== "object") return { Product: {} };
        if (payload.Product && typeof payload.Product === "object") return payload;
        if (payload.rows && typeof payload.rows === "object" && !Array.isArray(payload.rows) && payload.rows.Product) {
            return payload.rows;
        }
        if (payload.data?.Product && typeof payload.data.Product === "object") return payload.data;
        if (payload.data?.rows?.Product && typeof payload.data.rows.Product === "object") return payload.data.rows;
        if (payload.dropdownTree?.Product && typeof payload.dropdownTree.Product === "object") return payload.dropdownTree;
        if (payload.result?.Product && typeof payload.result.Product === "object") return payload.result;
        return { Product: {} };
    }

    function buildDropdownIndexFromTree(payload) {
        const productTree = payload?.Product && typeof payload.Product === "object" ? payload.Product : {};
        const productSet = new Set();
        const p2u = new Map();
        const u2s = new Map();
        const s2c = new Map();
        const c2b = new Map();
        const b2l = new Map();

        const puSet = new Map();
        const pusSet = new Map();
        const puscSet = new Map();
        const puscbSet = new Map();

        const ids = {
            product: new Map(),
            username: new Map(),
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

        for (const [productName, pNode] of Object.entries(productTree)) {
            const usersObj = pNode?.children && typeof pNode.children === "object" ? pNode.children : pNode;
            if (!usersObj || typeof usersObj !== "object") continue;
            productSet.add(productName);
            saveId(ids.product, productName, pNode);

            for (const [username, uNode] of Object.entries(usersObj)) {
                const suppliersObj = uNode?.children && typeof uNode.children === "object" ? uNode.children : uNode;
                if (!suppliersObj || typeof suppliersObj !== "object") continue;
                saveId(ids.username, username, uNode);
                addEdge(p2u, productName, username);

                for (const [supplierName, sNode] of Object.entries(suppliersObj)) {
                    const categoriesObj = sNode?.children && typeof sNode.children === "object" ? sNode.children : sNode;
                    if (!categoriesObj || typeof categoriesObj !== "object") continue;
                    saveId(ids.supplier, supplierName, sNode);
                    addEdge(u2s, username, supplierName);
                    addEdge(puSet, `${productName}\0${username}`, supplierName);

                    for (const [categoryName, cNode] of Object.entries(categoriesObj)) {
                        const brandsObj = cNode?.children && typeof cNode.children === "object" ? cNode.children : cNode;
                        if (!brandsObj || typeof brandsObj !== "object") continue;
                        saveId(ids.category, categoryName, cNode);
                        addEdge(s2c, supplierName, categoryName);
                        addEdge(pusSet, `${productName}\0${username}\0${supplierName}`, categoryName);

                        for (const [brandName, bNode] of Object.entries(brandsObj)) {
                            const locations = Array.isArray(bNode)
                                ? bNode
                                : (Array.isArray(bNode?.locations) ? bNode.locations : []);
                            saveId(ids.brand, brandName, bNode);
                            addEdge(c2b, categoryName, brandName);
                            const puscKey = `${productName}\0${username}\0${supplierName}\0${categoryName}`;
                            addEdge(puscSet, puscKey, brandName);

                            const puscbKey = `${puscKey}\0${brandName}`;
                            for (const item of locations) {
                                const loc = typeof item === "string" ? item : item?.label;
                                if (!loc) continue;
                                if (item && typeof item === "object") saveId(ids.location, loc, item);
                                addEdge(b2l, brandName, loc);
                                addEdge(puscbSet, puscbKey, loc);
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
            Product: Array.from(productSet),
            ids,
            byProduct: p2u,
            byUser: u2s,
            bySupplier: s2c,
            byCategory: c2b,
            byBrand: b2l,
            getUsers: (pList) => collect(p2u, toArr(pList)),
            getSuppliers: (pList, uList) => collect(puSet, toArr(pList).flatMap((p) => toArr(uList).map((u) => `${p}\0${u}`))),
            getCategories: (pList, uList, sList) => collect(pusSet, toArr(pList).flatMap((p) => toArr(uList).flatMap((u) => toArr(sList).map((s) => `${p}\0${u}\0${s}`)))),
            getBrands: (pList, uList, sList, cList) => collect(puscSet, toArr(pList).flatMap((p) => toArr(uList).flatMap((u) => toArr(sList).flatMap((s) => toArr(cList).map((c) => `${p}\0${u}\0${s}\0${c}`))))),
            getLocations: (pList, uList, sList, cList, bList) => collect(puscbSet, toArr(pList).flatMap((p) => toArr(uList).flatMap((u) => toArr(sList).flatMap((s) => toArr(cList).flatMap((c) => toArr(bList).map((b) => `${p}\0${u}\0${s}\0${c}\0${b}`))))))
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

    function clearDropdownTagState(key) {
        const host = document.getElementById(ddContainers[key]);
        if (!host) return;
        for (const attr of ddAttrs[key] || []) host.removeAttribute(attr);
    }

    function setTagAttr(host, attr, list) {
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

    function resolveUsernameForBatch(row, fallbackProductId = "") {
        const direct = row?.username ?? row?.userName ?? row?.createdBy ?? row?.createdByName ?? row?.soldBy ?? "";
        if (String(direct).trim()) return String(direct).trim();

        const batchId = String(row?.batchId ?? row?.batch_id ?? "").trim();
        if (Array.isArray(allRows) && allRows.length) {
            const byBatch = batchId ? allRows.find((r) => String(r.batchId ?? r.batch_id ?? "") === batchId) : null;
            const byProduct = !byBatch && fallbackProductId
                ? allRows.find((r) => String(r.productId ?? r.product_id ?? "") === String(fallbackProductId))
                : null;
            const match = byBatch || byProduct;
            const initUser = match?.username ?? match?.userName ?? match?.createdBy ?? "";
            if (String(initUser).trim()) return String(initUser).trim();
        }

        const selUsers = dd.username?.getValues() ?? [];
        if (selUsers.length) return selUsers.join(", ");
        return "-";
    }

    function disableAndClearFrom(keys) {
        const labels = {
            username: "-- Select Username --",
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

    function cascadeFromProduct() {
        const selectedProducts = dd.product?.getValues() ?? [];
        syncTag("product", "data-product-username", selectedProducts, dropdownIndex?.byProduct);
        if (!selectedProducts.length || !dropdownIndex) {
            disableAndClearFrom(["username", "supplier", "category", "brand", "location"]);
            return;
        }
        const users = dropdownIndex.getUsers(selectedProducts);
        const prevUsers = (dd.username?.getValues() ?? []).filter((u) => users.includes(u));
        setDropdownEnabled("username", dd.username, users.length > 0, "-- Select Username --");
        dd.username.setItems(toOptions(users), prevUsers);
        syncTag("username", "data-username-supplier", users, dropdownIndex.byUser);
        cascadeFromUsername();
    }

    function cascadeFromUsername() {
        const p = dd.product?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        if (!p.length || !u.length || !dropdownIndex) {
            disableAndClearFrom(["supplier", "category", "brand", "location"]);
            return;
        }
        const suppliers = dropdownIndex.getSuppliers(p, u);
        const prev = (dd.supplier?.getValues() ?? []).filter((s) => suppliers.includes(s));
        setDropdownEnabled("supplier", dd.supplier, suppliers.length > 0, "-- Select Supplier --");
        dd.supplier.setItems(toOptions(suppliers), prev);
        syncTag("supplier", "data-supplier-categories", suppliers, dropdownIndex.bySupplier);
        cascadeFromSupplier();
    }

    function cascadeFromSupplier() {
        const p = dd.product?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        if (!p.length || !u.length || !s.length || !dropdownIndex) {
            disableAndClearFrom(["category", "brand", "location"]);
            return;
        }
        const categories = dropdownIndex.getCategories(p, u, s);
        const prev = (dd.category?.getValues() ?? []).filter((c) => categories.includes(c));
        setDropdownEnabled("category", dd.category, categories.length > 0, "-- Select Category --");
        dd.category.setItems(toOptions(categories), prev);
        syncTag("category", "data-categories-brand", categories, dropdownIndex.byCategory);
        cascadeFromCategory();
    }

    function cascadeFromCategory() {
        const p = dd.product?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const c = dd.category?.getValues() ?? [];
        if (!p.length || !u.length || !s.length || !c.length || !dropdownIndex) {
            disableAndClearFrom(["brand", "location"]);
            return;
        }
        const brands = dropdownIndex.getBrands(p, u, s, c);
        const prev = (dd.brand?.getValues() ?? []).filter((b) => brands.includes(b));
        setDropdownEnabled("brand", dd.brand, brands.length > 0, "-- Select Brand --");
        dd.brand.setItems(toOptions(brands), prev);
        syncTag("brand", "data-brand-location", brands, dropdownIndex.byBrand);
        cascadeFromBrand();
    }

    function cascadeFromBrand() {
        const p = dd.product?.getValues() ?? [];
        const u = dd.username?.getValues() ?? [];
        const s = dd.supplier?.getValues() ?? [];
        const c = dd.category?.getValues() ?? [];
        const b = dd.brand?.getValues() ?? [];
        if (!p.length || !u.length || !s.length || !c.length || !b.length || !dropdownIndex) {
            disableAndClearFrom(["location"]);
            return;
        }
        const locations = dropdownIndex.getLocations(p, u, s, c, b);
        const prev = (dd.location?.getValues() ?? []).filter((l) => locations.includes(l));
        setDropdownEnabled("location", dd.location, locations.length > 0, "-- Select Location --");
        dd.location.setItems(toOptions(locations), prev);
        syncTag("location", null, locations, null);
        syncDateAndStatusState();
    }

    function initDropdownInstances() {
        if (!window.CmartDropdown) return;
        const defs = [
            ["product", "spProduct", "-- Select Product --", "Search product...", cascadeFromProduct],
            ["username", "spUsername", "-- Select Username --", "Search username...", cascadeFromUsername],
            ["supplier", "spSupplier", "-- Select Supplier --", "Search supplier...", cascadeFromSupplier],
            ["category", "spCategory", "-- Select Category --", "Search category...", cascadeFromCategory],
            ["brand", "spBrand", "-- Select Brand --", "Search brand...", cascadeFromBrand],
            ["location", "spLocation", "-- Select Location --", "Search location...", () => {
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
            const res = await fetch("/api/sale/product/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const payload = res.ok ? await res.json() : {};
            dropdownTree = extractProductTree(payload);
            dropdownIndex = buildDropdownIndexFromTree(dropdownTree);

            Object.keys(ddContainers).forEach(clearDropdownTagState);
            setTagAttr(document.getElementById(ddContainers.product), "data-options", dropdownIndex.Product);
            dd.product?.setItems(toOptions(dropdownIndex.Product), []);
            cascadeFromProduct();
            syncDateAndStatusState();

            if (loadHint) {
                loadHint.textContent = dropdownIndex.Product.length
                    ? `${dropdownIndex.Product.length} products loaded`
                    : "0 products loaded";
            }
            await handlePayloadNotice(payload, "Dropdown Notice");
        } catch (err) {
            console.error("Failed to load sale dropdowns:", err);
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

        if (mode === "daily") {
            return { startDate: todayStr, endDate: todayStr };
        }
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
        const productIds = selectedIds("product", dd.product?.getValues());
        const userIds = selectedIds("username", dd.username?.getValues());
        const supplierIds = selectedIds("supplier", dd.supplier?.getValues());
        const categoryIds = selectedIds("category", dd.category?.getValues());
        const brandIds = selectedIds("brand", dd.brand?.getValues());
        const locationIds = selectedIds("location", dd.location?.getValues());

        if (productIds.length) qs.set("productId", productIds.join(","));
        if (userIds.length) qs.set("userId", userIds.join(","));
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

    async function searchSales() {
        if (!validateDropdownFilters()) return;
        expandedBatchesByProduct.clear();
        if (pagerEl) {
            pagerEl.innerHTML = "";
            pagerEl.style.display = "none";
        }
        renderMainTableFooter([]);
        mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Loading...</td></tr>`;
        showCommonWaiting("Searching sale records...");
        try {
            const qs = buildFilterParams();
            const url = qs.toString() ? `/api/sale/product/search?${qs.toString()}` : "/api/sale/product/search";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const payload = res.ok ? await res.json() : {};
            const safeRows = unwrapRows(payload);

            renderMainTable(safeRows);
            renderSearchGraph(safeRows);
            await handlePayloadNotice(payload, "Search Notice");
        } catch (err) {
            console.error("Search failed:", err);
            renderMainTableFooter([]);
            mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Failed to load sale data.</td></tr>`;
            renderSearchGraph([]);
            hideCommonWaiting();
            await showPopupAlert("Unable to load sale report right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    function buildBatchSubTableHtml(batches) {
        if (!Array.isArray(batches) || !batches.length) {
            return `<td colspan="4">No batch records found for this product.</td>`;
        }
        const bodyHtml = batches.map((b) => `
            <tr>
                <td><a href="javascript:void(0)" class="sp-batch-link" data-batch-id="${escapeHtml(b.batchId)}">${escapeHtml(b.batchId)}</a></td>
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
                <table class="sp-sub-table">
                    <thead>
                    <tr>
                        <th>Batch ID</th><th>Supplier</th><th>Invoice No</th><th>Purchase Date</th>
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

    function renderMainTableFooter(rows) {
        const renderFooterFn = window.CmartCommon?.renderTableSummaryFooter || window.renderTableSummaryFooter;
        if (typeof renderFooterFn !== "function") return;
        renderFooterFn({
            table: mainTable,
            tfoot: mainFoot,
            rows,
            columns: [
                { type: "label", text: "Total", align: "center" },
                { type: "distinct", key: "productName", suffix: "" },
                { type: "sum", key: "sale", prefix: "₹", decimals: 2 },
                { type: "distinct", key: "status", suffix: "" }
            ]
        });
    }

    function renderMainTable(rows) {
        const list = Array.isArray(rows) ? rows : [];
        allRows = list;
        renderMainTableFooter(list);

        if (!mainTable || !mainBody) return;

        if (typeof window.attachTableSortAndPagination === "function") {
            const renderRow = (r) => {
                const pid = String(r.productId ?? "");
                const active = String(r.status).toLowerCase() === "active";
                const isExpanded = expandedBatchesByProduct.has(pid);

                const frag = document.createDocumentFragment();
                const tr = document.createElement("tr");
                tr.dataset.productId = pid;
                tr.innerHTML = `
                    <td style="text-align:center;">
                        <button type="button" class="sp-expand-btn ${isExpanded ? "open" : ""}" data-product-id="${escapeHtml(pid)}" title="Show batches">${isExpanded ? "v" : "&gt;"}</button>
                    </td>
                    <td>${escapeHtml(r.productName)}</td>
                    <td>
                        <a href="javascript:void(0)" class="sp-sale-link"
                           data-product-id="${escapeHtml(pid)}"
                           data-product-name="${escapeHtml(r.productName)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="sp-badge ${active ? "sp-badge-active" : "sp-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                `;
                frag.appendChild(tr);

                if (isExpanded) {
                    const subRow = document.createElement("tr");
                    subRow.className = "sp-sub-row";
                    subRow.innerHTML = buildBatchSubTableHtml(expandedBatchesByProduct.get(pid));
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
                    emptyHtml: `<tr><td colspan="4" class="sp-empty">No product sale records found.</td></tr>`,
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
            mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">No product sale records found.</td></tr>`;
            return;
        }
        mainBody.innerHTML = list.map((r) => {
            const active = String(r.status).toLowerCase() === "active";
            return `
                <tr data-product-id="${escapeHtml(r.productId)}">
                    <td style="text-align:center;">
                        <button type="button" class="sp-expand-btn" data-product-id="${escapeHtml(r.productId)}" title="Show batches">&gt;</button>
                    </td>
                    <td>${escapeHtml(r.productName)}</td>
                    <td>
                        <a href="javascript:void(0)" class="sp-sale-link"
                           data-product-id="${escapeHtml(r.productId)}"
                           data-product-name="${escapeHtml(r.productName)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="sp-badge ${active ? "sp-badge-active" : "sp-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                </tr>`;
        }).join("");
    }

        function averageNumericColumn(rows, key, decimals = 2, suffix = "%") {
            const list = Array.isArray(rows) ? rows : [];
            if (!list.length) return "";
            const sum = list.reduce((acc, r) => {
                const n = Number(String(r?.[key] ?? 0).replace(/[₹,\s%]/g, ""));
                return acc + (Number.isFinite(n) ? n : 0);
            }, 0);
            return `${(sum / list.length).toFixed(decimals)}${suffix}`;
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
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="sp-qr-thumb" data-idx="${idx}" style="cursor:pointer;" title="Click to preview & print QR" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
                    emptyHtml: `<tr><td colspan="14" class="sp-empty">No products found for this batch.</td></tr>`,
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
            modalBody.innerHTML = `<tr><td colspan="14" class="sp-empty">No products found for this batch.</td></tr>`;
            return;
        }
        modalBody.innerHTML = list.map((p, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="sp-qr-thumb" data-idx="${idx}" style="cursor:pointer;" title="Click to preview & print QR" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
            </tr>`).join("");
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
        const items = typeof mapFn === "function"
            ? mapFn(modalProductsCache, activeModalBatchId)
            : modalProductsCache;
        if (typeof printFn === "function") {
            printFn(activeModalBatchId, items);
        }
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
        if (typeof printFn === "function") {
            printFn(item.qrCode, [item]);
        }
    }

    function renderSearchGraph(rows) {
        const card = document.getElementById("spChartCard");
        const canvas = document.getElementById("spPricingChart");
        const subtitle = document.getElementById("spChartSubtitle");
        const wrap = canvas?.parentElement;
        if (!card || !canvas) return;

        const list = Array.isArray(rows) ? rows : [];
        lastSearchRows = list;
        if (!list.length) {
            card.style.display = "none";
            if (pricingChart) {
                pricingChart.destroy();
                pricingChart = null;
            }
            return;
        }

        card.style.display = "block";
        const normalizedAll = list.map((r) => ({
            label: String(r.productName ?? "-"),
            totalPurchase: toNum(r.purchaseAmount),
            sale: toNum(r.sale),
            profitLoss: toNum(r.profitLoss),
            profitPct: toNum(r.profitPercent),
            discMrp: toNum(r.discountPercent),
            discBatch: toNum(r.discountPercentOnBatch)
        }));

        const totalSale = normalizedAll.reduce((s, x) => s + x.sale, 0);
        const totalPurchase = normalizedAll.reduce((s, x) => s + x.totalPurchase, 0);
        const totalPL = normalizedAll.reduce((s, x) => s + x.profitLoss, 0);
        const avgDisc = normalizedAll.reduce((s, x) => s + x.discBatch, 0) / normalizedAll.length;

        const kpiSale = document.getElementById("spKpiSale");
        const kpiPurchase = document.getElementById("spKpiPurchase");
        const kpiPL = document.getElementById("spKpiProfitLoss");
        const kpiDisc = document.getElementById("spKpiBatchDisc");
        if (kpiSale) kpiSale.textContent = `₹${totalSale.toFixed(2)}`;
        if (kpiPurchase) kpiPurchase.textContent = `₹${totalPurchase.toFixed(2)}`;
        if (kpiPL) {
            kpiPL.textContent = `${totalPL < 0 ? "-" : ""}₹${Math.abs(totalPL).toFixed(2)}`;
            kpiPL.className = `sp-kpi-value ${totalPL < 0 ? "sp-kpi-loss" : "sp-kpi-profit"}`;
        }
        if (kpiDisc) kpiDisc.textContent = `${avgDisc.toFixed(2)}%`;

        const plotRows = [...normalizedAll].sort((a, b) => b.sale - a.sale).slice(0, 12);
        if (wrap) {
            wrap.style.overflowX = "auto";
            canvas.style.minWidth = `${Math.max(720, plotRows.length * 110)}px`;
        }
        if (typeof Chart === "undefined") return;

        const amountDatasets = [
            {
                label: "Sale Amount (₹)",
                data: plotRows.map((x) => x.sale),
                backgroundColor: "#16a34a",
                yAxisID: "yAmt"
            },
            {
                label: "Purchase Cost (₹)",
                data: plotRows.map((x) => x.totalPurchase),
                backgroundColor: "#475569",
                yAxisID: "yAmt"
            },
            {
                label: "Profit / Loss (₹)",
                data: plotRows.map((x) => x.profitLoss),
                backgroundColor: plotRows.map((x) => (x.profitLoss >= 0 ? "#0ea5e9" : "#dc2626")),
                yAxisID: "yAmt"
            }
        ];

        const marginDatasets = [
            {
                label: "Profit (%)",
                data: plotRows.map((x) => x.profitPct),
                backgroundColor: "#f59e0b",
                yAxisID: "yPct"
            },
            {
                label: "Discount (%) On MRP",
                data: plotRows.map((x) => x.discMrp),
                backgroundColor: "#ec4899",
                yAxisID: "yPct"
            },
            {
                label: "Discount (%) On Batch",
                data: plotRows.map((x) => x.discBatch),
                backgroundColor: "#fb7185",
                yAxisID: "yPct"
            }
        ];

        const isMarginMode = chartMode === "percent";
        const datasets = isMarginMode ? marginDatasets : amountDatasets;

        if (subtitle) {
            subtitle.textContent = isMarginMode
                ? `${normalizedAll.length} product(s) found — showing Profit & Discount (%) for top ${plotRows.length}`
                : `${normalizedAll.length} product(s) found — showing Sale, Purchase & Profit/Loss for top ${plotRows.length}`;
        }

        if (pricingChart) pricingChart.destroy();
        pricingChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.label), datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: { ticks: { maxRotation: 20, autoSkip: false } },
                    yAmt: {
                        display: !isMarginMode,
                        position: "left",
                        beginAtZero: true
                    },
                    yPct: {
                        display: isMarginMode,
                        position: "right",
                        beginAtZero: true,
                        suggestedMax: 100,
                        grid: { drawOnChartArea: isMarginMode }
                    }
                }
            }
        });
    }

    async function handleSaleClick(link) {
            const productId = link.dataset.productId || "";
            const productName = link.dataset.productName || "";
            if (!productId) return;

            let rows = [];
            let noticePayload = null;
            let requestFailed = false;

            showCommonWaiting("Loading bill details...");
            try {
                const qs = buildFilterParams();
                qs.delete("productIds");
                qs.delete("productId");
                const url = `/api/sale/product/${encodeURIComponent(productId)}/bills${qs.toString() ? "?" + qs.toString() : ""}`;
                const res = await fetch(url, { credentials: "same-origin" });
                if (res.status === 401 || res.redirected) {
                    window.location.href = "/";
                    return;
                }
                if (!res.ok) {
                    requestFailed = true;
                } else {
                    const data = await res.json().catch(() => ({}));
                    rows = unwrapRows(data);
                    if (data && !Array.isArray(data) && data.notice) noticePayload = data;
                }
            } catch (err) {
                console.error("Failed to fetch sale bills:", err);
                requestFailed = true;
                noticePayload = { notice: "Unable to load bill details right now.", alertType: "info" };
            } finally {
                hideCommonWaiting();
            }

            if (!rows.length) {
                if (noticePayload) {
                    await handlePayloadNotice(noticePayload, "Bill Notice");
                } else {
                    await showPopupAlert(
                        requestFailed ? "Bill details endpoint is not available." : "No bill records found.",
                        "info",
                        "Bill Details"
                    );
                }
                return;
            }

            document.getElementById("spSaleBillModal")?.remove();
            const billCache = new Map();
            const totalSale = rows.reduce((s, r) => s + toNum(r.saleAmount), 0);

            const rowsHtml = rows.map((r, i) => {
                const billNo = String(r.billNo ?? (i + 1)).trim();
                const username = resolveUsernameForBatch(r, productId);
                const rowProductName = r.productName ?? productName ?? "-";
                const imgSrc = resolveBillImageSrc(r);
                const key = String(i);

                billCache.set(key, {
                    billNo,
                    username,
                    productName: rowProductName,
                    imgSrc
                });

                return `
                    <tr>
                        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
                            <a href="javascript:void(0)" class="sp-bill-link" data-bill-key="${escapeHtml(key)}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(billNo)}</a>
                        </td>
                        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(username)}</td>
                        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(rowProductName)}</td>
                        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.saleAmount).toFixed(2)}</td>
                    </tr>`;
            }).join("");

            const backdrop = document.createElement("div");
            backdrop.id = "spSaleBillModal";
            backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;";
            backdrop.innerHTML = `
                <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 18px 40px rgba(0,0,0,0.3);max-height:88vh;display:flex;flex-direction:column;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                        <h3 style="margin:0;font-size:18px;font-weight:700;">Sale — ${escapeHtml(productName)}</h3>
                        <button type="button" id="spBillCloseTop" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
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
                        <button type="button" id="spBillCloseBottom" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;">Close</button>
                    </div>
                </div>
            `;
            document.body.appendChild(backdrop);
            const close = () => backdrop.remove();
            backdrop.querySelector("#spBillCloseTop")?.addEventListener("click", close);
            backdrop.querySelector("#spBillCloseBottom")?.addEventListener("click", close);
            backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
            backdrop.querySelector("tbody")?.addEventListener("click", (e) => {
                const billLink = e.target.closest(".sp-bill-link");
                if (!billLink) return;
                const meta = billCache.get(billLink.dataset.billKey || "");
                if (meta) openBillImagePrintModal(meta);
            });
        }

    async function toggleBatchSubTable(btn) {
        const productId = btn.dataset.productId;
        const parentRow = btn.closest("tr");
        if (!productId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("sp-sub-row")) {
            existingSub.remove();
            expandedBatchesByProduct.delete(productId);
            btn.classList.remove("open");
            btn.textContent = ">";
            return;
        }

        btn.classList.add("open");
        btn.textContent = "v";
        const subRow = document.createElement("tr");
        subRow.className = "sp-sub-row";
        subRow.innerHTML = `<td colspan="4">Loading batch details...</td>`;
        parentRow.insertAdjacentElement("afterend", subRow);

        showCommonWaiting("Loading batch details...");
        try {
            const qs = buildFilterParams();
            qs.delete("productIds");
            qs.delete("productId");
            const url = `/api/sale/product/${encodeURIComponent(productId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`;
            const res = await fetch(url, { credentials: "same-origin" });
            const payload = res.ok ? await res.json() : {};
            const batches = unwrapRows(payload);

            if (!batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this product.</td>`;
                await handlePayloadNotice(payload, "Batch Notice");
                return;
            }

            expandedBatchesByProduct.set(productId, batches);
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
        if (modalPagerEl) {
            modalPagerEl.innerHTML = "";
            modalPagerEl.style.display = "none";
        }
        modalBody.innerHTML = `<tr><td colspan="14" class="sp-empty">Loading...</td></tr>`;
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
            if (modalPagerEl) {
                modalPagerEl.innerHTML = "";
                modalPagerEl.style.display = "none";
            }
            modalBody.innerHTML = `<tr><td colspan="14" class="sp-empty">Failed to load product details.</td></tr>`;
            hideCommonWaiting();
            await showPopupAlert("Unable to load product details right now.", "info", "Notice");
        } finally {
            hideCommonWaiting();
        }
    }

    dateEl?.addEventListener("change", syncCustomDateVisibility);
    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        dd.product?.setValues([], true);
        cascadeFromProduct();
        Object.keys(ddContainers).forEach(clearDropdownTagState);
        setTagAttr(document.getElementById(ddContainers.product), "data-options", dropdownIndex?.Product || []);
        if (dateEl) dateEl.value = "";
        if (dateFromEl) dateFromEl.value = "";
        if (dateToEl) dateToEl.value = "";
        syncCustomDateVisibility();
        if (statusEl) statusEl.value = "";
        syncDateAndStatusState();
        chartMode = "amount";
        syncModeButtons();
        expandedBatchesByProduct.clear();
        renderMainTableFooter([]);
        if (pagerEl) {
            pagerEl.innerHTML = "";
            pagerEl.style.display = "none";
        }
        if (mainTableCtrl) {
            mainTableCtrl.setRows([]);
        } else {
            mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Select filters and click Search.</td></tr>`;
        }
        renderSearchGraph([]);
    });

    document.querySelectorAll(".sp-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            chartMode = btn.dataset.mode === "percent" ? "percent" : "amount";
            syncModeButtons();
            renderSearchGraph(lastSearchRows);
        });
    });

    mainBody?.addEventListener("click", (e) => {
        const saleLink = e.target.closest(".sp-sale-link");
        if (saleLink) { handleSaleClick(saleLink); return; }
        const expBtn = e.target.closest(".sp-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".sp-batch-link");
        if (batchLink) openBatchProductPopup(batchLink.dataset.batchId || "");
    });

    modalBody?.addEventListener("click", (e) => {
        const thumb = e.target.closest(".sp-qr-thumb");
        if (!thumb) return;
        const idx = Number(thumb.dataset.idx);
        if (!Number.isNaN(idx) && modalProductsCache[idx]) {
            openSingleQrPreview(modalProductsCache[idx]);
        }
    });

    printBatchQrBtn?.addEventListener("click", printBatchQrSheet);
    printSingleQrBtn?.addEventListener("click", printSingleQrSheet);
    closeSingleQrBtn?.addEventListener("click", () => {
        if (singleQrModal) singleQrModal.style.display = "none";
    });
    singleQrModal?.addEventListener("click", (e) => {
        if (e.target === singleQrModal) singleQrModal.style.display = "none";
    });

    closeModalBtn?.addEventListener("click", () => { modal.style.display = "none"; });
    modal?.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });

    function resolveBillImageSrc(row) {
            const raw = row?.billImageBase64 ?? "";
            if (!raw || typeof raw !== "string") return "";
            const s = raw.trim();
            if (!s) return "";
            if (s.startsWith("data:") || s.startsWith("http://") || s.startsWith("https://") || s.startsWith("/")) {
                return s;
            }
            return `data:image/png;base64,${s}`;
        }

    function openBillImagePrintModal(billMeta) {
            document.getElementById("spBillImageModal")?.remove();

            const billNo = billMeta.billNo || "-";
            const username = billMeta.username || "-";
            const productName = billMeta.productName || "-";
            const imgSrc = billMeta.imgSrc || "";

            const backdrop = document.createElement("div");
            backdrop.id = "spBillImageModal";
            backdrop.style.cssText =
                "position:fixed;inset:0;background:rgba(15,23,42,0.68);display:flex;" +
                "align-items:center;justify-content:center;z-index:100001;padding:16px;";

            backdrop.innerHTML = `
                <div style="background:#fff;color:#0f172a;width:100%;max-width:760px;border-radius:10px;padding:18px 20px;box-shadow:0 20px 45px rgba(0,0,0,0.35);max-height:92vh;display:flex;flex-direction:column;gap:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
                        <h3 style="margin:0;font-size:17px;font-weight:700;">Bill Image — ${escapeHtml(billNo)}</h3>
                        <div style="display:flex;gap:8px;align-items:center;">
                            <button type="button" id="spPrintBillImgBtn" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:7px 14px;font-weight:600;cursor:pointer;">Print Bill</button>
                            <button type="button" id="spBillImgCloseBtn" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
                        </div>
                    </div>
                    <div style="font-size:12.5px;color:#334155;display:flex;gap:16px;flex-wrap:wrap;">
                        <span><strong>Bill No:</strong> ${escapeHtml(billNo)}</span>
                        <span><strong>Username:</strong> ${escapeHtml(username)}</span>
                        <span><strong>Product:</strong> ${escapeHtml(productName)}</span>
                    </div>
                    <div style="overflow:auto;border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#f8fafc;text-align:center;min-height:240px;display:flex;align-items:center;justify-content:center;">
                        ${imgSrc
                            ? `<img id="spBillPreviewImg" src="${escapeHtml(imgSrc)}" alt="Bill ${escapeHtml(billNo)}" style="max-width:100%;max-height:68vh;object-fit:contain;background:#fff;border:1px solid #e2e8f0;">`
                            : `<div style="color:#64748b;font-size:13.5px;">Bill image not available for Bill No: ${escapeHtml(billNo)}.</div>`}
                    </div>
                </div>
            `;

            document.body.appendChild(backdrop);

            const close = () => backdrop.remove();
            backdrop.querySelector("#spBillImgCloseBtn")?.addEventListener("click", close);
            backdrop.addEventListener("click", (e) => {
                if (e.target === backdrop) close();
            });

            backdrop.querySelector("#spPrintBillImgBtn")?.addEventListener("click", () => {
                if (!imgSrc) {
                    showPopupAlert("No bill image available to print.", "info", "Print Bill");
                    return;
                }
                const win = window.open("", "_blank", "width=900,height=760");
                if (!win) {
                    showPopupAlert("Please allow popups to print the bill image.", "warning", "Popup Blocked");
                    return;
                }
                win.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Bill - ${escapeHtml(billNo)}</title>
                        <style>
                            @page { size: A4 portrait; margin: 10mm; }
                            body { margin: 0; font-family: Arial, sans-serif; text-align: center; color: #0f172a; }
                            .head { font-size: 13px; font-weight: 700; margin-bottom: 10px; }
                            img { max-width: 100%; max-height: 92vh; object-fit: contain; }
                        </style>
                    </head>
                    <body>
                        <div class="head">Bill No: ${escapeHtml(billNo)} | User: ${escapeHtml(username)}</div>
                        <img src="${escapeHtml(imgSrc)}" alt="Bill ${escapeHtml(billNo)}">
                        <script>window.onload = () => { window.print(); };<\/script>
                    </body>
                    </html>
                `);
                win.document.close();
            });
        }

    loadInitialDropdowns();
})();
