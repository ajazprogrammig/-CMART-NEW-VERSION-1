console.log("create product dtaills..........");

window.ReportProductDetails = {
    columnDefs: [
        { key: "batchId", label: "Batch" },
        { key: "productId", label: "Product ID" },
        { key: "categoryName", label: "Category" },
        { key: "brandName", label: "Brand" },
        { key: "supplierName", label: "Supplier" },
        { key: "invoiceNo", label: "Invoice No." },
        { key: "purchaseDate", label: "Purchasing Date" },
        { key: "manufacturingDate", label: "Manufacturing Date" },
        { key: "expiryDate", label: "Expiry Date" },
        { key: "numberOfProduct", label: "Number of Product" },
        { key: "purchaseAmount", label: "Purchase Amount" },
        { key: "profitPercentage", label: "Profit Percentage (%)" },
        { key: "mrp", label: "MRP" },
        { key: "discountPercentage", label: "Discount (%) on MRP" },
        { key: "saleAmount", label: "Sale Amount" },
        { key: "discountPercentOnBatch", label: "Discount (%) on Batch" },
        { key: "batchAmount", label: "Batch Amount" }
    ],

    esc(v) {
        return String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    },

    toDateStr(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return y + "-" + m + "-" + day;
    },

    getDateRange(mode) {
        const now = new Date();
        if (mode === "Daily") {
            const s = this.toDateStr(now);
            return { startDate: s, endDate: s };
        }
        if (mode === "Weekly") {
            const diff = (now.getDay() + 6) % 7;
            const start = new Date(now);
            start.setDate(now.getDate() - diff);
            const end = new Date(start);
            end.setDate(start.getDate() + 6);
            return { startDate: this.toDateStr(start), endDate: this.toDateStr(end) };
        }
        if (mode === "Monthly") {
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            return { startDate: this.toDateStr(start), endDate: this.toDateStr(end) };
        }
        return null;
    },

    createCheckDropdown(container, labelText, placeholderText, attrName, includeNone) {
        const self = this;
        const safeAttr = self.esc(attrName || "options");

        container.innerHTML =
            '<div class="prd-filter-row">' +
            '<label class="prd-filter-label">' + self.esc(labelText) + "</label>" +
            '<div class="prd-dd-wrap">' +
            '<button type="button" class="prd-dd-btn"><span class="prd-dd-text">' + self.esc(placeholderText) + '</span><span>▾</span></button>' +
            '<div class="prd-dd-menu">' +
            '<input type="text" class="prd-dd-search" placeholder="Search..." ' + safeAttr + '="">' +
            '<label class="prd-dd-item"><input type="checkbox" class="prd-dd-all"><span>All</span></label>' +
            '<div class="prd-dd-list"></div>' +
            "</div>" +
            "</div>" +
            "</div>";

        const btn = container.querySelector(".prd-dd-btn");
        const textEl = container.querySelector(".prd-dd-text");
        const menu = container.querySelector(".prd-dd-menu");
        const searchEl = container.querySelector(".prd-dd-search");
        const allCb = container.querySelector(".prd-dd-all");
        const listEl = container.querySelector(".prd-dd-list");

        const selected = new Set();
        let onChangeCb = null;

        const notifyChange = () => {
            if (typeof onChangeCb === "function") {
                onChangeCb(Array.from(selected));
            }
        };

        const readOptionsFromAttr = () => {
            const raw = String(searchEl.getAttribute(attrName) || "").trim();
            const baseList = raw
                ? Array.from(new Set(raw.split(",").map((s) => s.trim()).filter(Boolean)))
                : [];
            if (includeNone) {
                return ["None"].concat(baseList.filter((x) => x !== "None"));
            }
            return baseList.filter((x) => x !== "None");
        };

        const updateLabel = () => {
            textEl.textContent = selected.size === 0
                ? placeholderText
                : Array.from(selected).join(", ");
        };

        const renderOptions = () => {
            const allOpts = readOptionsFromAttr();
            const q = searchEl.value.trim().toLowerCase();
            const filtered = q
                ? allOpts.filter((o) => o.toLowerCase().indexOf(q) !== -1)
                : allOpts;

            allCb.checked = allOpts.length > 0 && selected.size === allOpts.length;

            listEl.innerHTML = filtered.map((opt) => {
                const checked = selected.has(opt) ? "checked" : "";
                return '<label class="prd-dd-item"><input type="checkbox" class="prd-dd-opt" value="' +
                    self.esc(opt) + '" ' + checked + "><span>" + self.esc(opt) + "</span></label>";
            }).join("");
        };

        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = menu.classList.contains("open");
            document.querySelectorAll(".prd-dd-menu.open").forEach((m) => m.classList.remove("open"));
            if (!isOpen) {
                menu.classList.add("open");
                renderOptions();
            }
        });

        document.addEventListener("click", (e) => {
            if (!container.contains(e.target)) {
                menu.classList.remove("open");
            }
        });

        searchEl.addEventListener("input", renderOptions);

        allCb.addEventListener("change", () => {
            const allOpts = readOptionsFromAttr();
            selected.clear();
            if (allCb.checked) {
                allOpts.forEach((o) => selected.add(o));
            }
            updateLabel();
            renderOptions();
            notifyChange();
        });

        listEl.addEventListener("change", (e) => {
            const cb = e.target.closest(".prd-dd-opt");
            if (!cb) return;
            if (cb.checked) selected.add(cb.value);
            else selected.delete(cb.value);
            updateLabel();
            renderOptions();
            notifyChange();
        });

        updateLabel();

        return {
            setOptions(arr) {
                const uniqueList = Array.from(
                    new Set(
                        (arr || [])
                            .map((x) => {
                                if (x && typeof x === "object") {
                                    return x.status ?? x.username ?? x.city ?? x.locationName ??
                                        x.supplierName ?? x.categoryName ?? x.brandName ??
                                        x.productName ?? x.name ?? "";
                                }
                                return x;
                            })
                            .map((v) => String(v ?? "").trim())
                            .filter((v) => v && v !== "None")
                    )
                );
                searchEl.setAttribute(attrName, uniqueList.join(","));
                selected.clear();
                updateLabel();
                renderOptions();
            },
            setSelected(arr) {
                const validSet = new Set(readOptionsFromAttr());
                selected.clear();
                (arr || []).forEach((v) => {
                    const s = String(v ?? "").trim();
                    if (s && validSet.has(s)) selected.add(s);
                });
                updateLabel();
                renderOptions();
            },
            getSelected() {
                return Array.from(selected);
            },
            onChange(fn) {
                onChangeCb = fn;
            }
        };
    },

    mapRow(r) {
        return {
            batchId: r.batchId ?? r.batch_id ?? "",
            productId: r.productId ?? r.product_id ?? "",
            productName: r.productName ?? r.product_name ?? "",
            categoryName: r.categoryName ?? r.category ?? r.category_name ?? "",
            brandName: r.brandName ?? r.brand ?? r.brand_name ?? "",
            supplierName: r.supplierName ?? r.supplier_name ?? "",
            invoiceNo: r.invoiceNo ?? r.invoice_no ?? "",
            purchaseDate: r.purchaseDate ?? r.purchase_date ?? "",
            manufacturingDate: r.manufacturingDate ?? r.manufacturing_date ?? "",
            expiryDate: r.expiryDate ?? r.expiry_date ?? "",
            numberOfProduct: r.numberOfProduct ?? r.stockQty ?? r.quantity_received ?? "",
            purchaseAmount: r.purchaseAmount ?? r.purchase_price ?? "",
            profitPercentage: r.profitPercentage ?? r.profit_percent ?? "",
            mrp: r.mrp ?? "",
            discountPercentage: r.discountPercentage ?? r.discount_percent ?? "",
            saleAmount: r.saleAmount ?? r.sale_amount ?? r.selling_price ?? "",
            discountPercentOnBatch: r.discountPercentOnBatch ?? r.discount_percent_on_batch ?? "",
            batchAmount: r.batchAmount ?? r.batch_amount ?? ""
        };
    },

    renderGoodTable(container, rows) {
        const self = this;
        if (!Array.isArray(rows) || rows.length === 0) {
            container.innerHTML = '<div class="prd-empty-state">No records found.</div>';
            return;
        }

        const thead =
            "<thead><tr>" +
            '<th class="num-col">SR.NO.</th>' +
            self.columnDefs.map((c) => "<th>" + self.esc(c.label) + "</th>").join("") +
            "</tr></thead>";

        const tbody =
            "<tbody>" +
            rows.map((row, idx) => {
                const tds = self.columnDefs.map((c) => {
                    const val = row[c.key];
                    const txt = (val !== null && typeof val === "object") ? JSON.stringify(val) : (val ?? "");
                    return "<td>" + self.esc(txt) + "</td>";
                }).join("");
                return "<tr>" +
                    '<td class="num-col">' + (idx + 1) + "</td>" +
                    tds +
                    "</tr>";
            }).join("") +
            "</tbody>";

        container.innerHTML =
            '<div class="prd-table-scroll">' +
            '<table class="cmart-report-table">' + thead + tbody + "</table>" +
            "</div>";
    },

    async mount(vp) {
        const self = this;
        vp.innerHTML =
            '<div class="prd-report-card">' +
            '<h2 class="prd-report-title">Product Details Report</h2>' +
            '<div class="prd-filters-stack">' +
            '<div id="rowUsername"></div>' +
            '<div id="rowLocation"></div>' +
            '<div id="rowSupplier"></div>' +
            '<div id="rowCategory"></div>' +
            '<div id="rowBrand"></div>' +
            '<div id="rowProduct"></div>' +
            '<div id="rowStatus"></div>' +
            '<div class="prd-filter-row">' +
            '<label class="prd-filter-label" for="prdDateSelect">Date *</label>' +
            '<select id="prdDateSelect" class="prd-date-select">' +
            '<option value="" selected>Select Date</option>' +
            '<option value="Daily">Daily</option>' +
            '<option value="Weekly">Weekly</option>' +
            '<option value="Monthly">Monthly</option>' +
            '<option value="Custom">Custom</option>' +
            "</select>" +
            "</div>" +
            '<div id="prdCustomBox" class="prd-custom-dates" style="display:none;">' +
            '<div class="prd-filter-row">' +
            '<label class="prd-filter-label" for="prdStartDate">Start</label>' +
            '<input type="date" id="prdStartDate" class="prd-date-input">' +
            "</div>" +
            '<div class="prd-filter-row">' +
            '<label class="prd-filter-label" for="prdEndDate">End</label>' +
            '<input type="date" id="prdEndDate" class="prd-date-input">' +
            "</div>" +
            "</div>" +
            '<div class="prd-action-row">' +
            '<button type="button" id="prdSearchBtn" class="prd-search-btn">Search</button>' +
            "</div>" +
            "</div>" +
            '<div id="prdError" class="prd-error"></div>' +
            '<div id="prdTableBox" class="prd-table-box"></div>' +
            "</div>";

        const ddUsername = self.createCheckDropdown(vp.querySelector("#rowUsername"), "Username", "Select Username", "username", true);
        const ddLocation = self.createCheckDropdown(vp.querySelector("#rowLocation"), "Location", "Select Location", "location", true);
        const ddSupplier = self.createCheckDropdown(vp.querySelector("#rowSupplier"), "Supplier", "Select Supplier", "supplier", true);
        const ddCategory = self.createCheckDropdown(vp.querySelector("#rowCategory"), "Category", "Select Category", "category", true);
        const ddBrand = self.createCheckDropdown(vp.querySelector("#rowBrand"), "Brand", "Select Brand", "brand", true);
        const ddProduct = self.createCheckDropdown(vp.querySelector("#rowProduct"), "Product *", "Select Product", "product", false);
        const ddStatus = self.createCheckDropdown(vp.querySelector("#rowStatus"), "Status *", "Select Status", "status", false);

        const dateSelect = vp.querySelector("#prdDateSelect");
        const customBox = vp.querySelector("#prdCustomBox");
        const startInput = vp.querySelector("#prdStartDate");
        const endInput = vp.querySelector("#prdEndDate");
        const errEl = vp.querySelector("#prdError");
        const tableBox = vp.querySelector("#prdTableBox");

        const safeFetchJson = async (url) => {
            try {
                const r = await fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" } });
                const txt = await r.text();
                let j = null;
                try { j = JSON.parse(txt); } catch (_) { j = txt; }
                console.log("DROPDOWN API =>", url, "STATUS:", r.status, "DATA:", j);
                if (!r.ok) return [];
                return Array.isArray(j) ? j : (Array.isArray(j && j.data) ? j.data : []);
            } catch (err) {
                console.warn("DROPDOWN API ERROR =>", url, err);
                return [];
            }
        };

        const [users, locs, sups, cats, brds, prods] = await Promise.all([
            safeFetchJson("/api/users?userType=1"),
            safeFetchJson("/api/locations"),
            safeFetchJson("/api/suppliers"),
            safeFetchJson("/api/categories"),
            safeFetchJson("/api/brands"),
            safeFetchJson("/api/inventory-products")
        ]);

        ddUsername.setOptions(users.map((u) => u && u.username));
        ddLocation.setOptions(locs.map((l) => l && (l.city ?? l.locationName ?? l.localArea ?? l.name)));
        ddSupplier.setOptions(sups.map((s) => s && (s.supplierName ?? s.supplier_name ?? s.name)));
        ddCategory.setOptions(cats.map((c) => c && (c.categoryName ?? c.category_name ?? c.name)));
        ddBrand.setOptions(brds.map((b) => (typeof b === "string" ? b : (b && (b.brandName ?? b.brand_name ?? b.name ?? b.brand)))));
        ddProduct.setOptions(prods.map((p) => p && (p.productName ?? p.product_name)));

        const productStatusMap = new Map();
        (prods || []).forEach((p) => {
            if (!p || typeof p !== "object") return;
            const pName = String(p.productName ?? p.product_name ?? "").trim();
            if (!pName) return;

            let pStatus = "";
            if (p.status !== undefined && p.status !== null && String(p.status).trim() !== "") {
                pStatus = String(p.status).trim().toUpperCase();
            } else if (p.active !== undefined && p.active !== null) {
                pStatus = Number(p.active) === 0 ? "INACTIVE" : "ACTIVE";
            } else if (p.is_active !== undefined && p.is_active !== null) {
                pStatus = Number(p.is_active) === 0 ? "INACTIVE" : "ACTIVE";
            }

            if (pStatus) {
                productStatusMap.set(pName, pStatus);
            }
        });

        ddProduct.onChange((selectedProducts) => {
            const list = Array.isArray(selectedProducts) ? selectedProducts : [];
            const statuses = Array.from(
                new Set(
                    list
                        .map((name) => productStatusMap.get(String(name).trim()))
                        .filter(Boolean)
                )
            );
            ddStatus.setOptions(statuses);
            if (statuses.length > 0) {
                ddStatus.setSelected(statuses);
            }
        });

        dateSelect.addEventListener("change", () => {
            const val = dateSelect.value;
            if (val === "Custom") {
                customBox.style.display = "flex";
            } else {
                customBox.style.display = "none";
                const range = self.getDateRange(val);
                startInput.value = range ? range.startDate : "";
                endInput.value = range ? range.endDate : "";
            }
        });

        vp.querySelector("#prdSearchBtn").addEventListener("click", async () => {
            errEl.textContent = "";

            const selUser = ddUsername.getSelected();
            const selLoc = ddLocation.getSelected();
            const selSup = ddSupplier.getSelected();
            const selCat = ddCategory.getSelected();
            const selBrd = ddBrand.getSelected();
            const selPrd = ddProduct.getSelected();
            const selSta = ddStatus.getSelected();
            const dateVal = dateSelect.value;

            if (
                selUser.length === 0 ||
                selLoc.length === 0 ||
                selSup.length === 0 ||
                selCat.length === 0 ||
                selBrd.length === 0 ||
                selPrd.length === 0 ||
                selSta.length === 0 ||
                !dateVal
            ) {
                errEl.textContent = "Sabhi dropdowns aur Product, Status, Date select karna zaroori hai.";
                return;
            }

            if (dateVal === "Custom" && (!startInput.value || !endInput.value)) {
                errEl.textContent = "Custom date ke liye Start aur End date dono zaroori hain.";
                return;
            }

            if (startInput.value && endInput.value && startInput.value > endInput.value) {
                errEl.textContent = "Start Date End Date se badi nahi ho sakti.";
                return;
            }

            const toNullIfNone = (arr) => arr.filter((v) => v !== "None");
            const cleanUser = toNullIfNone(selUser);
            const cleanLoc = toNullIfNone(selLoc);
            const cleanSup = toNullIfNone(selSup);
            const cleanCat = toNullIfNone(selCat);
            const cleanBrd = toNullIfNone(selBrd);

            const params = new URLSearchParams();
            params.set("username", cleanUser.length ? cleanUser.join(",") : "null");
            params.set("location", cleanLoc.length ? cleanLoc.join(",") : "null");
            params.set("supplier", cleanSup.length ? cleanSup.join(",") : "null");
            params.set("category", cleanCat.length ? cleanCat.join(",") : "null");
            params.set("brand", cleanBrd.length ? cleanBrd.join(",") : "null");
            params.set("product", selPrd.join(","));
            params.set("status", selSta.join(","));
            params.set("dateMode", dateVal);
            if (startInput.value) params.set("startDate", startInput.value);
            if (endInput.value) params.set("endDate", endInput.value);

            const url = "/api/inventory-products?" + params.toString();
            console.log("PRODUCT REPORT REQUEST =>", { method: "GET", url });

            const res = await fetch(url, {
                method: "GET",
                credentials: "same-origin",
                headers: { Accept: "application/json" }
            });

            const rawText = await res.text();
            let parsed = rawText;
            try { parsed = JSON.parse(rawText); } catch (_) {}

            console.log("PRODUCT REPORT RESPONSE =>", { status: res.status, ok: res.ok, data: parsed });

            const rawList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed && parsed.data) ? parsed.data : []);
            const mapped = rawList.map((r) => self.mapRow(r));
            self.renderGoodTable(tableBox, mapped);
        });
    }
};