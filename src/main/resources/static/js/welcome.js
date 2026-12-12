document.addEventListener("DOMContentLoaded", async () => {
    const loggedUserText = document.getElementById("loggedUserText");
    const logoutBtn = document.getElementById("logoutBtn");
    const welcomeDefaultCard = document.getElementById("welcomeDefaultCard");
    const dynamicSectionWrap = document.getElementById("dynamicSectionWrap");
    const dynamicViewPort = document.getElementById("dynamicViewPort");
    const brandHomeLink = document.getElementById("brandHomeLink");
    const topHomeLink = document.getElementById("topHomeLink");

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

    await loadScriptOnce("/js/cmart-api.js");
    await Promise.all([
        loadScriptOnce("/js/cmart-barcode.js"),
        loadScriptOnce("/js/cmart-supplier.js"),
        loadScriptOnce("/js/cmart-crud.js"),
        loadScriptOnce("/js/cmart-billing.js"),
        loadScriptOnce("/js/cmart-report.js")
    ]);

    const sessionData = await window.CmartApi.checkSession();
    if (sessionData && loggedUserText && (sessionData.username || sessionData.email || sessionData.user)) {
        loggedUserText.textContent = sessionData.username || sessionData.email || sessionData.user;
    }

    const reportMenu = document.querySelector('[data-page="Supplier2"]')?.closest(".cmart-dropdown-menu, .dropdown-menu, ul, div");
    if (reportMenu && !reportMenu.dataset.cmartPopulated) {
        reportMenu.dataset.cmartPopulated = "true";
        const extraReports = [
            { page: "SaleDetails", label: "Sale Details" },
            { page: "ProfitLoss", label: "Profit & Loss" },
            { page: "StockReport", label: "Stock Report" },
            { page: "ProductDetails", label: "Product Details" },
            { page: "BatchDetails", label: "Batch Details" }
        ];
        extraReports.forEach((item) => {
            if (!reportMenu.querySelector(`[data-page="${item.page}"]`)) {
                const a = document.createElement("a");
                a.href = "#" + item.page;
                a.className = reportMenu.querySelector("a")?.className || "cmart-menu-item";
                a.dataset.page = item.page;
                a.textContent = item.label;
                reportMenu.prepend(a);
            }
        });
    }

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
    if (logoutBtn) logoutBtn.addEventListener("click", () => window.CmartApi.logout());

    async function openPage(pageKey) {
        if (!pageKey) return;
        if (pageKey === "Home") {
            showHomeView();
            return;
        }

        if (welcomeDefaultCard) welcomeDefaultCard.style.display = "none";
        if (dynamicSectionWrap) dynamicSectionWrap.style.display = "block";
        setActiveNav(pageKey);
        history.replaceState(null, "", "#" + pageKey);

        if ((pageKey === "Barcode" || pageKey === "QRCode" || pageKey === "CreateQRCode") && window.CmartBarcodeModule) {
            window.CmartBarcodeModule.mount(dynamicViewPort);
            hydrateBarcodeDropdownAttributes(dynamicViewPort);
        } else if (pageKey === "Supplier" && window.CmartSupplierModule) {
            window.CmartSupplierModule.mount(dynamicViewPort);
        } else if ((pageKey === "Billing" || pageKey === "ScanProduct" || pageKey === "SaleProduct" || pageKey === "GetProduct") && window.CmartBillingModule) {
            window.CmartBillingModule.mount(dynamicViewPort);
        } else if (window.CmartReportModule && window.CmartReportModule.hasPage(pageKey)) {
            await window.CmartReportModule.mount(dynamicViewPort, pageKey);
        } else if (window.CmartCrudModule && window.CmartCrudModule.hasPage(pageKey)) {
            await window.CmartCrudModule.mount(dynamicViewPort, pageKey);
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

    const pathName = (window.location.pathname || "").toLowerCase();
    const hashKey = (window.location.hash || "").replace(/^#/, "");
    if (["Barcode", "QRCode", "CreateQRCode"].includes(hashKey) || pathName === "/qrcode") {
        await openPage("Barcode");
    } else if (hashKey === "Supplier" || pathName === "/suppliers" || pathName === "/supplier.html") {
        await openPage("Supplier");
    } else if (["Billing", "ScanProduct", "SaleProduct", "GetProduct"].includes(hashKey) || ["/get-product", "/sale-product"].includes(pathName)) {
        await openPage("SaleProduct");
    } else if (window.CmartReportModule && window.CmartReportModule.hasPage(hashKey)) {
        await openPage(hashKey);
    } else if (window.CmartCrudModule && window.CmartCrudModule.hasPage(hashKey)) {
        await openPage(hashKey);
    } else {
        showHomeView();
    }
});