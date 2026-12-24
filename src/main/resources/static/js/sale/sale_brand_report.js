(() => {
    const brandEl = document.getElementById("sbBrand");
    const productEl = document.getElementById("sbProduct");
    const supplierEl = document.getElementById("sbSupplier");
    const usernameEl = document.getElementById("sbUsername");
    const categoryEl = document.getElementById("sbCategory");
    const locationEl = document.getElementById("sbLocation");
    const dateEl = document.getElementById("sbDate");
    const statusEl = document.getElementById("sbStatus");

    const searchBtn = document.getElementById("sbSearchBtn");
    const resetBtn = document.getElementById("sbResetBtn");
    const loadHint = document.getElementById("sbLoadHint");
    const mainBody = document.getElementById("sbMainBody");

    const modal = document.getElementById("sbProductModal");
    const modalTitle = document.getElementById("sbModalTitle");
    const modalBody = document.getElementById("sbModalBody");
    const closeModalBtn = document.getElementById("sbCloseModalBtn");

    let allRows = [];
    let sbChart = null;
    let sbChartMode = "both"; // "both" | "sale" | "pl"
    let lastSearchRows = [];

    const escapeHtml = (v) => String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const toNum = (v) => {
        const n = Number(String(v ?? 0).replace(/[₹,\s]/g, ""));
        return Number.isFinite(n) ? n : 0;
    };

    const uniqueOptions = (rows, valKey, labelKey) => {
        const map = new Map();
        rows.forEach((r) => {
            const val = r[valKey];
            const label = r[labelKey];
            if (val === undefined || val === null || val === "" || String(val) === "0") return;
            const key = String(val);
            if (!map.has(key)) map.set(key, label ? String(label) : key);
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

    function cascadeFromBrand() {
        const bId = brandEl?.value || "";
        resetSelect(productEl, "-- Select Product --");
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(usernameEl, "-- Select Username --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(locationEl, "-- Select Location --");
        if (!bId) return;
        const filtered = allRows.filter((r) => String(r.brandId) === bId);
        fillSelect(productEl, uniqueOptions(filtered, "productId", "productName"), "-- Select Product --", false);
    }

    function cascadeFromProduct() {
        const bId = brandEl?.value || "";
        const pId = productEl?.value || "";
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(usernameEl, "-- Select Username --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(locationEl, "-- Select Location --");
        if (!bId || !pId) return;
        const filtered = allRows.filter((r) => String(r.brandId) === bId && String(r.productId) === pId);
        fillSelect(supplierEl, uniqueOptions(filtered, "supplierId", "supplierName"), "-- Select Supplier --", false);
    }

    function cascadeFromSupplier() {
        const bId = brandEl?.value || "";
        const pId = productEl?.value || "";
        const sId = supplierEl?.value || "";
        resetSelect(usernameEl, "-- Select Username --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(locationEl, "-- Select Location --");
        if (!bId || !pId || !sId) return;
        const filtered = allRows.filter((r) => String(r.brandId) === bId && String(r.productId) === pId && String(r.supplierId) === sId);
        fillSelect(usernameEl, uniqueOptions(filtered, "userId", "username"), "-- Select Username --", false);
    }

    function cascadeFromUsername() {
        const bId = brandEl?.value || "";
        const pId = productEl?.value || "";
        const sId = supplierEl?.value || "";
        const uId = usernameEl?.value || "";
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(locationEl, "-- Select Location --");
        if (!bId || !pId || !sId || !uId) return;
        const filtered = allRows.filter((r) => String(r.brandId) === bId && String(r.productId) === pId && String(r.supplierId) === sId && String(r.userId) === uId);
        fillSelect(categoryEl, uniqueOptions(filtered, "categoryId", "categoryName"), "-- Select Category --", false);
    }

    function cascadeFromCategory() {
        const bId = brandEl?.value || "";
        const pId = productEl?.value || "";
        const sId = supplierEl?.value || "";
        const uId = usernameEl?.value || "";
        const cId = categoryEl?.value || "";
        resetSelect(locationEl, "-- Select Location --");
        if (!bId || !pId || !sId || !uId || !cId) return;
        const filtered = allRows.filter((r) => String(r.brandId) === bId && String(r.productId) === pId && String(r.supplierId) === sId && String(r.userId) === uId && String(r.categoryId) === cId);
        fillSelect(locationEl, uniqueOptions(filtered, "locationId", "locationLabel"), "-- Select Location --", false);
    }

    async function loadInitialDropdowns() {
        try {
            const res = await fetch("/api/sale/brand/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            allRows = Array.isArray(data?.rows) ? data.rows : [];

            fillSelect(brandEl, uniqueOptions(allRows, "brandId", "brandName"), "-- Select Brand --", false);
            cascadeFromBrand();

            const dates = uniqueOptions(allRows, "saleDate", "saleDate").sort((a, b) => b.value.localeCompare(a.value));
            fillSelect(dateEl, dates, "-- All Dates --", false);
            if (dateEl) dateEl.disabled = false;

            const statuses = uniqueOptions(allRows, "brandStatus", "brandStatus");
            fillSelect(statusEl, statuses, "-- All Status --", false);
            if (statusEl) statusEl.disabled = false;

            if (loadHint) loadHint.textContent = `${allRows.length} sale records loaded`;
        } catch (err) {
            console.error("Failed to load brand sale dropdowns:", err);
            if (loadHint) loadHint.textContent = "Init API failed - check Network/Console.";
            if (brandEl) brandEl.disabled = false;
            if (dateEl) dateEl.disabled = false;
            if (statusEl) statusEl.disabled = false;
        }
    }

    function buildFilterParams() {
        const qs = new URLSearchParams();
        if (brandEl?.value) qs.set("brandId", brandEl.value);
        if (productEl?.value) qs.set("productId", productEl.value);
        if (supplierEl?.value) qs.set("supplierId", supplierEl.value);
        if (usernameEl?.value) qs.set("userId", usernameEl.value);
        if (categoryEl?.value) qs.set("categoryId", categoryEl.value);
        if (locationEl?.value) qs.set("locationId", locationEl.value);
        if (dateEl?.value) qs.set("saleDate", dateEl.value);
        if (statusEl?.value) qs.set("status", statusEl.value);
        return qs;
    }

    function renderBrandGraph(rows) {
        const card = document.getElementById("sbChartCard");
        const canvas = document.getElementById("sbSaleChart");
        const subtitle = document.getElementById("sbChartSubtitle");
        if (!card || !canvas) return;

        const list = Array.isArray(rows) ? rows : [];
        lastSearchRows = list;

        if (!list.length) {
            card.style.display = "none";
            if (sbChart) { sbChart.destroy(); sbChart = null; }
            return;
        }
        card.style.display = "block";

        const normalized = list.map((r) => ({
            brandName: String(r.brandName ?? "-"),
            sale: toNum(r.sale),
            purchase: toNum(r.purchaseAmount ?? r.purchase_amount),
            profitLoss: toNum(r.profitLoss ?? r.profit_loss)
        }));

        const totalSale = normalized.reduce((s, x) => s + x.sale, 0);
        const totalPurchase = normalized.reduce((s, x) => s + x.purchase, 0);
        const totalPL = normalized.reduce((s, x) => s + x.profitLoss, 0);

        document.getElementById("sbKpiSale").textContent = `₹${totalSale.toFixed(2)}`;
        document.getElementById("sbKpiPurchase").textContent = `₹${totalPurchase.toFixed(2)}`;
        const plEl = document.getElementById("sbKpiPL");
        plEl.textContent = `${totalPL < 0 ? "-" : ""}₹${Math.abs(totalPL).toFixed(2)}`;
        plEl.className = `sb-kpi-value ${totalPL < 0 ? "sb-kpi-loss" : "sb-kpi-profit"}`;
        document.getElementById("sbKpiBrands").textContent = String(normalized.length);

        const plotRows = [...normalized].sort((a, b) => b.sale - a.sale).slice(0, 12);
        if (subtitle) {
            subtitle.textContent = `${normalized.length} brand(s) — showing top ${plotRows.length} in graph`;
        }

        canvas.style.minWidth = `${Math.max(680, plotRows.length * 120)}px`;
        if (typeof Chart === "undefined") return;

        const datasets = [];
        if (sbChartMode === "both" || sbChartMode === "sale") {
            datasets.push({
                label: "Sale Amt (₹)",
                data: plotRows.map((x) => x.sale),
                backgroundColor: "#2563eb"
            });
        }
        if (sbChartMode === "both" || sbChartMode === "pl") {
            datasets.push({
                label: "Profit / Loss (₹)",
                data: plotRows.map((x) => x.profitLoss),
                backgroundColor: plotRows.map((x) => (x.profitLoss >= 0 ? "#16a34a" : "#dc2626"))
            });
        }

        if (sbChart) sbChart.destroy();
        sbChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.brandName), datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: { title: { display: true, text: "Brand" } },
                    y: { beginAtZero: true, title: { display: true, text: "Amount (₹)" } }
                }
            }
        });
    }

    async function searchSales() {
        mainBody.innerHTML = `<tr><td colspan="4" class="sb-empty">Loading...</td></tr>`;
        try {
            const qs = buildFilterParams();
            const url = qs.toString() ? `/api/sale/brand/search?${qs.toString()}` : "/api/sale/brand/search";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const rows = await res.json();
            const safeRows = Array.isArray(rows) ? rows : [];
            renderMainTable(safeRows);
            renderBrandGraph(safeRows);
        } catch (err) {
            console.error("Brand sale search failed:", err);
            mainBody.innerHTML = `<tr><td colspan="4" class="sb-empty">Failed to load sale data.</td></tr>`;
            renderBrandGraph([]);
        }
    }

    function renderMainTable(rows) {
        if (!rows.length) {
            mainBody.innerHTML = `<tr><td colspan="4" class="sb-empty">No brand sale records found.</td></tr>`;
            return;
        }
        mainBody.innerHTML = rows.map((r) => {
            const active = String(r.status).toLowerCase() === "active";
            return `
                <tr data-brand-id="${escapeHtml(r.brandId)}">
                    <td style="text-align:center;">
                        <button type="button" class="sb-expand-btn" data-brand-id="${escapeHtml(r.brandId)}" title="Show batches">&gt;</button>
                    </td>
                    <td>${escapeHtml(r.brandName)}</td>
                    <td>
                        <a href="javascript:void(0)" class="sb-sale-link"
                           data-brand-id="${escapeHtml(r.brandId)}"
                           data-brand-name="${escapeHtml(r.brandName)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="sb-badge ${active ? "sb-badge-active" : "sb-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                </tr>`;
        }).join("");
    }

    function openBrandSalePopup({ brandName, rows, fallbackTotalSale }) {
        document.getElementById("sbSaleBillModal")?.remove();
        const list = Array.isArray(rows) ? rows : [];
        const totalSale = list.length
            ? list.reduce((s, r) => s + toNum(r.soldAmount ?? r.saleAmount ?? r.sellingPrice), 0)
            : toNum(fallbackTotalSale);

        const rowsHtml = list.length
            ? list.map((r, i) => `
                <tr>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${i + 1}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
                        <a href="javascript:void(0)" class="sb-popup-batch-link" data-batch-id="${escapeHtml(r.batchId)}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(r.batchId ?? "-")}</a>
                    </td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(r.productName ?? "-")}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.soldAmount ?? r.saleAmount ?? r.sellingPrice).toFixed(2)}</td>
                </tr>`).join("")
            : `<tr><td colspan="5" style="padding:14px;text-align:center;color:#64748b;">No sale records found for this brand.</td></tr>`;

        const backdrop = document.createElement("div");
        backdrop.id = "sbSaleBillModal";
        backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;";
        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 18px 40px rgba(0,0,0,0.3);max-height:88vh;display:flex;flex-direction:column;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:18px;font-weight:700;">Sale — ${escapeHtml(brandName)}</h3>
                    <button type="button" id="sbBillCloseTop" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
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
                    <button type="button" id="sbBillCloseBottom" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        const close = () => backdrop.remove();
        backdrop.querySelector("#sbBillCloseTop")?.addEventListener("click", close);
        backdrop.querySelector("#sbBillCloseBottom")?.addEventListener("click", close);
        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
        backdrop.querySelector("tbody")?.addEventListener("click", (e) => {
            const bLink = e.target.closest(".sb-popup-batch-link");
            if (!bLink) return;
            close();
            openBatchProductPopup(bLink.dataset.batchId || "");
        });
    }

    async function handleSaleClick(link) {
        const brandId = link.dataset.brandId || "";
        const brandName = link.dataset.brandName || "";
        const fallbackTotalSale = link.dataset.sale || 0;
        if (!brandId) return;

        let rows = [];
        try {
            const qs = buildFilterParams();
            qs.delete("brandId");
            const res = await fetch(`/api/sale/brand/${encodeURIComponent(brandId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            if (res.ok) {
                const data = await res.json().catch(() => []);
                rows = Array.isArray(data) ? data : [];
            }
        } catch (err) {
            console.error("Failed to fetch brand sale breakdown:", err);
        }
        openBrandSalePopup({ brandName, rows, fallbackTotalSale });
    }

    async function toggleBatchSubTable(btn) {
        const brandId = btn.dataset.brandId;
        const parentRow = btn.closest("tr");
        if (!brandId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("sb-sub-row")) {
            existingSub.remove();
            btn.classList.remove("open");
            btn.textContent = ">";
            return;
        }

        btn.classList.add("open");
        btn.textContent = "v";
        const subRow = document.createElement("tr");
        subRow.className = "sb-sub-row";
        subRow.innerHTML = `<td colspan="4">Loading batch details...</td>`;
        parentRow.insertAdjacentElement("afterend", subRow);

        try {
            const qs = buildFilterParams();
            qs.delete("brandId");
            const res = await fetch(`/api/sale/brand/${encodeURIComponent(brandId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            const batches = res.ok ? await res.json() : [];

            if (!Array.isArray(batches) || !batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this brand.</td>`;
                return;
            }

            const bodyHtml = batches.map((b) => `
                <tr>
                    <td><a href="javascript:void(0)" class="sb-batch-link" data-batch-id="${escapeHtml(b.batchId)}">${escapeHtml(b.batchId)}</a></td>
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

            subRow.innerHTML = `
                <td colspan="4">
                    <table class="sb-sub-table">
                        <thead>
                        <tr>
                            <th>Batch ID</th><th>Product Name</th><th>Supplier</th><th>Invoice No</th>
                            <th>Purchase Date</th><th>Mfg Date</th><th>Expiry Date</th><th>Purchase Price</th>
                            <th>MRP</th><th>Selling Price</th><th>Qty Received</th><th>Qty Available</th>
                            <th>Sold Qty</th><th>Sold Amount</th><th>Status</th>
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
        modalBody.innerHTML = `<tr><td colspan="14" class="sb-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        try {
            const res = await fetch(`/api/sale/brand/batch/${encodeURIComponent(batchId)}/products`, { credentials: "same-origin" });
            const products = res.ok ? await res.json() : [];
            if (!Array.isArray(products) || !products.length) {
                modalBody.innerHTML = `<tr><td colspan="14" class="sb-empty">No products found for this batch.</td></tr>`;
                return;
            }
            modalBody.innerHTML = products.map((p, idx) => `
                <tr>
                    <td>${idx + 1}</td>
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="sb-qr-thumb" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
            modalBody.innerHTML = `<tr><td colspan="14" class="sb-empty">Failed to load product details.</td></tr>`;
        }
    }

    brandEl?.addEventListener("change", cascadeFromBrand);
    productEl?.addEventListener("change", cascadeFromProduct);
    supplierEl?.addEventListener("change", cascadeFromSupplier);
    usernameEl?.addEventListener("change", cascadeFromUsername);
    categoryEl?.addEventListener("change", cascadeFromCategory);

    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        if (brandEl) brandEl.value = "";
        cascadeFromBrand();
        if (dateEl) dateEl.value = "";
        if (statusEl) statusEl.value = "";
        mainBody.innerHTML = `<tr><td colspan="4" class="sb-empty">Select filters and click Search.</td></tr>`;
        renderBrandGraph([]);
    });

    document.querySelectorAll(".sb-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".sb-mode-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            sbChartMode = btn.dataset.mode || "both";
            renderBrandGraph(lastSearchRows);
        });
    });

    mainBody?.addEventListener("click", (e) => {
        const saleLink = e.target.closest(".sb-sale-link");
        if (saleLink) { handleSaleClick(saleLink); return; }
        const expBtn = e.target.closest(".sb-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".sb-batch-link");
        if (batchLink) openBatchProductPopup(batchLink.dataset.batchId || "");
    });

    closeModalBtn?.addEventListener("click", () => { modal.style.display = "none"; });
    modal?.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });

    loadInitialDropdowns();
})();