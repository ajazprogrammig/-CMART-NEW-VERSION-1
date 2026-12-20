(() => {
    const productEl = document.getElementById("spProduct");
    const usernameEl = document.getElementById("spUsername");
    const supplierEl = document.getElementById("spSupplier");
    const categoryEl = document.getElementById("spCategory");
    const brandEl = document.getElementById("spBrand");
    const locationEl = document.getElementById("spLocation");
    const dateEl = document.getElementById("spDate");
    const statusEl = document.getElementById("spStatus");

    const searchBtn = document.getElementById("spSearchBtn");
    const resetBtn = document.getElementById("spResetBtn");
    const loadHint = document.getElementById("spLoadHint");
    const mainBody = document.getElementById("spMainBody");

    const modal = document.getElementById("spProductModal");
    const modalTitle = document.getElementById("spModalTitle");
    const modalBody = document.getElementById("spModalBody");
    const closeModalBtn = document.getElementById("spCloseModalBtn");

    let allRows = [];

    const escapeHtml = (v) => String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const uniqueOptions = (rows, valKey, labelKey) => {
        const map = new Map();
        rows.forEach((r) => {
            const val = r[valKey];
            const label = r[labelKey];
            if (val === undefined || val === null || val === "" || String(val) === "0") return;
            const key = String(val);
            if (!map.has(key)) {
                map.set(key, label ? String(label) : key);
            }
        });
        return Array.from(map.entries()).map(([value, text]) => ({ value, text }));
    };

    function fillSelect(selectEl, options, placeholder, keepDisabled) {
        if (!selectEl) return;
        selectEl.innerHTML = `<option value="">${placeholder}</option>`;
        if (keepDisabled || !options.length) {
            selectEl.value = "";
            selectEl.disabled = true;
            return;
        }
        options.forEach((opt) => {
            const o = document.createElement("option");
            o.value = opt.value;
            o.textContent = opt.text;
            selectEl.appendChild(o);
        });
        selectEl.disabled = false;
    }

    function resetSelect(selectEl, placeholder) {
        if (!selectEl) return;
        selectEl.innerHTML = `<option value="">${placeholder}</option>`;
        selectEl.value = "";
        selectEl.disabled = true;
    }

    function cascadeFromProduct() {
        const pId = productEl.value;
        if (!pId) {
            resetSelect(usernameEl, "-- Select Username --");
            resetSelect(supplierEl, "-- Select Supplier --");
            resetSelect(categoryEl, "-- Select Category --");
            resetSelect(brandEl, "-- Select Brand --");
            resetSelect(locationEl, "-- Select Location --");
            return;
        }
        const filtered = allRows.filter((r) => String(r.productId) === pId);
        fillSelect(usernameEl, uniqueOptions(filtered, "userId", "username"), "-- Select Username --", false);
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
    }

    function cascadeFromUsername() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        if (!pId || !uId) {
            resetSelect(supplierEl, "-- Select Supplier --");
            resetSelect(categoryEl, "-- Select Category --");
            resetSelect(brandEl, "-- Select Brand --");
            resetSelect(locationEl, "-- Select Location --");
            return;
        }
        const filtered = allRows.filter((r) => String(r.productId) === pId && String(r.userId) === uId);
        fillSelect(supplierEl, uniqueOptions(filtered, "supplierId", "supplierName"), "-- Select Supplier --", false);
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
    }

    function cascadeFromSupplier() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        const sId = supplierEl.value;
        if (!pId || !uId || !sId) {
            resetSelect(categoryEl, "-- Select Category --");
            resetSelect(brandEl, "-- Select Brand --");
            resetSelect(locationEl, "-- Select Location --");
            return;
        }
        const filtered = allRows.filter(
            (r) => String(r.productId) === pId && String(r.userId) === uId && String(r.supplierId) === sId
        );
        fillSelect(categoryEl, uniqueOptions(filtered, "categoryId", "categoryName"), "-- Select Category --", false);
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
    }

    function cascadeFromCategory() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        const sId = supplierEl.value;
        const cId = categoryEl.value;
        if (!pId || !uId || !sId || !cId) {
            resetSelect(brandEl, "-- Select Brand --");
            resetSelect(locationEl, "-- Select Location --");
            return;
        }
        const filtered = allRows.filter(
            (r) => String(r.productId) === pId && String(r.userId) === uId && String(r.supplierId) === sId && String(r.categoryId) === cId
        );
        fillSelect(brandEl, uniqueOptions(filtered, "brandId", "brandName"), "-- Select Brand --", false);
        resetSelect(locationEl, "-- Select Location --");
    }

    function cascadeFromBrand() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        const sId = supplierEl.value;
        const cId = categoryEl.value;
        const bId = brandEl.value;
        if (!pId || !uId || !sId || !cId || !bId) {
            resetSelect(locationEl, "-- Select Location --");
            return;
        }
        const filtered = allRows.filter(
            (r) =>
                String(r.productId) === pId &&
                String(r.userId) === uId &&
                String(r.supplierId) === sId &&
                String(r.categoryId) === cId &&
                String(r.brandId) === bId
        );
        fillSelect(locationEl, uniqueOptions(filtered, "locationId", "locationLabel"), "-- Select Location --", false);
    }

    async function loadInitialDropdowns() {
        try {
            const res = await fetch("/api/sale/product/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json() : {};
            allRows = Array.isArray(data?.rows) ? data.rows : [];

            fillSelect(productEl, uniqueOptions(allRows, "productId", "productName"), "-- Select Product --", false);
            resetSelect(usernameEl, "-- Select Username --");
            resetSelect(supplierEl, "-- Select Supplier --");
            resetSelect(categoryEl, "-- Select Category --");
            resetSelect(brandEl, "-- Select Brand --");
            resetSelect(locationEl, "-- Select Location --");

            const dates = uniqueOptions(allRows, "saleDate", "saleDate").sort((a, b) => b.value.localeCompare(a.value));
            fillSelect(dateEl, dates, "-- All Dates --", false);
            dateEl.disabled = false;

            const statuses = uniqueOptions(allRows, "productStatus", "productStatus");
            fillSelect(statusEl, statuses, "-- All Status --", false);
            statusEl.disabled = false;

            if (loadHint) loadHint.textContent = `${allRows.length} sale records loaded`;
        } catch (err) {
            console.error("Failed to load sale dropdowns:", err);
            if (loadHint) loadHint.textContent = "Failed to load dropdown data.";
        }
    }

    function buildFilterParams() {
        const qs = new URLSearchParams();
        if (productEl.value) qs.set("productId", productEl.value);
        if (usernameEl.value) qs.set("userId", usernameEl.value);
        if (supplierEl.value) qs.set("supplierId", supplierEl.value);
        if (categoryEl.value) qs.set("categoryId", categoryEl.value);
        if (brandEl.value) qs.set("brandId", brandEl.value);
        if (locationEl.value) qs.set("locationId", locationEl.value);
        if (dateEl.value) qs.set("saleDate", dateEl.value);
        if (statusEl.value) qs.set("status", statusEl.value);
        return qs;
    }

    async function searchSales() {
        mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Loading...</td></tr>`;
        try {
            const qs = buildFilterParams();
            const url = qs.toString() ? `/api/sale/product/search?${qs.toString()}` : "/api/sale/product/search";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const rows = res.ok ? await res.json() : [];
            renderMainTable(Array.isArray(rows) ? rows : []);
        } catch (err) {
            console.error("Search failed:", err);
            mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Failed to load sale data.</td></tr>`;
        }
    }

    function renderMainTable(rows) {
        if (!rows.length) {
            mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">No product sale records found.</td></tr>`;
            return;
        }
        mainBody.innerHTML = rows.map((r) => {
            const active = String(r.status).toLowerCase() === "active";
            return `
                <tr data-product-id="${escapeHtml(r.productId)}">
                    <td style="text-align:center;">
                        <button type="button" class="sp-expand-btn" data-product-id="${escapeHtml(r.productId)}" title="Show batches">&gt;</button>
                    </td>
                    <td>${escapeHtml(r.productName)}</td>
                    <td>₹${escapeHtml(r.sale ?? 0)}</td>
                    <td><span class="sp-badge ${active ? "sp-badge-active" : "sp-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                </tr>`;
        }).join("");
    }

    async function toggleBatchSubTable(btn) {
        const productId = btn.dataset.productId;
        const parentRow = btn.closest("tr");
        if (!productId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("sp-sub-row")) {
            existingSub.remove();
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

        try {
            const qs = buildFilterParams();
            qs.delete("productId");
            const url = `/api/sale/product/${encodeURIComponent(productId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`;
            const res = await fetch(url, { credentials: "same-origin" });
            const batches = res.ok ? await res.json() : [];

            if (!Array.isArray(batches) || !batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this product.</td>`;
                return;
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

            subRow.innerHTML = `
                <td colspan="4">
                    <table class="sp-sub-table">
                        <thead>
                        <tr>
                            <th>Batch ID</th>
                            <th>Supplier</th>
                            <th>Invoice No</th>
                            <th>Purchase Date</th>
                            <th>Mfg Date</th>
                            <th>Expiry Date</th>
                            <th>Purchase Price</th>
                            <th>MRP</th>
                            <th>Selling Price</th>
                            <th>Qty Received</th>
                            <th>Qty Available</th>
                            <th>Sold Qty</th>
                            <th>Sold Amount</th>
                            <th>Status</th>
                        </tr>
                        </thead>
                        <tbody>${bodyHtml}</tbody>
                    </table>
                </td>`;
        } catch (err) {
            console.error("Batch sub-table load failed:", err);
            subRow.innerHTML = `<td colspan="4">Failed to load batch details.</td>`;
        }
    }

    async function openBatchProductPopup(batchId) {
        if (!batchId) return;
        modalTitle.textContent = `Product Details — ${batchId}`;
        modalBody.innerHTML = `<tr><td colspan="14" class="sp-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        try {
            const res = await fetch(`/api/sale/batch/${encodeURIComponent(batchId)}/products`, { credentials: "same-origin" });
            const products = res.ok ? await res.json() : [];
            if (!Array.isArray(products) || !products.length) {
                modalBody.innerHTML = `<tr><td colspan="14" class="sp-empty">No products found for this batch.</td></tr>`;
                return;
            }
            modalBody.innerHTML = products.map((p, idx) => `
                <tr>
                    <td>${idx + 1}</td>
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="sp-qr-thumb" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
        } catch (err) {
            console.error("Failed to load popup products:", err);
            modalBody.innerHTML = `<tr><td colspan="14" class="sp-empty">Failed to load product details.</td></tr>`;
        }
    }

    productEl.addEventListener("change", cascadeFromProduct);
    usernameEl.addEventListener("change", cascadeFromUsername);
    supplierEl.addEventListener("change", cascadeFromSupplier);
    categoryEl.addEventListener("change", cascadeFromCategory);
    brandEl.addEventListener("change", cascadeFromBrand);

    searchBtn.addEventListener("click", searchSales);
    resetBtn.addEventListener("click", () => {
        productEl.value = "";
        cascadeFromProduct();
        dateEl.value = "";
        statusEl.value = "";
        mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Select filters and click Search.</td></tr>`;
    });

    mainBody.addEventListener("click", (e) => {
        const expBtn = e.target.closest(".sp-expand-btn");
        if (expBtn) {
            toggleBatchSubTable(expBtn);
            return;
        }
        const batchLink = e.target.closest(".sp-batch-link");
        if (batchLink) {
            openBatchProductPopup(batchLink.dataset.batchId || "");
        }
    });

    closeModalBtn.addEventListener("click", () => { modal.style.display = "none"; });
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });

    document.getElementById("spLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });

    loadInitialDropdowns();
})();
