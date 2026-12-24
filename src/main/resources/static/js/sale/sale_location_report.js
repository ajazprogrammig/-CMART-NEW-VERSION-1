(() => {
    const locationEl = document.getElementById("slLocation");
    const productEl = document.getElementById("slProduct");
    const usernameEl = document.getElementById("slUsername");
    const supplierEl = document.getElementById("slSupplier");
    const categoryEl = document.getElementById("slCategory");
    const brandEl = document.getElementById("slBrand");
    const dateEl = document.getElementById("slDate");
    const statusEl = document.getElementById("slStatus");

    const searchBtn = document.getElementById("slSearchBtn");
    const resetBtn = document.getElementById("slResetBtn");
    const loadHint = document.getElementById("slLoadHint");
    const mainBody = document.getElementById("slMainBody");

    const modal = document.getElementById("slProductModal");
    const modalTitle = document.getElementById("slModalTitle");
    const modalBody = document.getElementById("slModalBody");
    const closeModalBtn = document.getElementById("slCloseModalBtn");

    let allRows = [];
    let slChart = null;
    let slChartMode = "both"; // "both" | "sale" | "pl"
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

    function cascadeFromLocation() {
        const lId = locationEl?.value || "";
        resetSelect(productEl, "-- Select Product --");
        resetSelect(usernameEl, "-- Select Username --");
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        if (!lId) return;
        const filtered = allRows.filter((r) => String(r.locationId) === lId);
        fillSelect(productEl, uniqueOptions(filtered, "productId", "productName"), "-- Select Product --", false);
    }

    function cascadeFromProduct() {
        const lId = locationEl?.value || "";
        const pId = productEl?.value || "";
        resetSelect(usernameEl, "-- Select Username --");
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        if (!lId || !pId) return;
        const filtered = allRows.filter((r) => String(r.locationId) === lId && String(r.productId) === pId);
        fillSelect(usernameEl, uniqueOptions(filtered, "userId", "username"), "-- Select Username --", false);
    }

    function cascadeFromUsername() {
        const lId = locationEl?.value || "";
        const pId = productEl?.value || "";
        const uId = usernameEl?.value || "";
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        if (!lId || !pId || !uId) return;
        const filtered = allRows.filter((r) => String(r.locationId) === lId && String(r.productId) === pId && String(r.userId) === uId);
        fillSelect(supplierEl, uniqueOptions(filtered, "supplierId", "supplierName"), "-- Select Supplier --", false);
    }

    function cascadeFromSupplier() {
        const lId = locationEl?.value || "";
        const pId = productEl?.value || "";
        const uId = usernameEl?.value || "";
        const sId = supplierEl?.value || "";
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        if (!lId || !pId || !uId || !sId) return;
        const filtered = allRows.filter((r) => String(r.locationId) === lId && String(r.productId) === pId && String(r.userId) === uId && String(r.supplierId) === sId);
        fillSelect(categoryEl, uniqueOptions(filtered, "categoryId", "categoryName"), "-- Select Category --", false);
    }

    function cascadeFromCategory() {
        const lId = locationEl?.value || "";
        const pId = productEl?.value || "";
        const uId = usernameEl?.value || "";
        const sId = supplierEl?.value || "";
        const cId = categoryEl?.value || "";
        resetSelect(brandEl, "-- Select Brand --");
        if (!lId || !pId || !uId || !sId || !cId) return;
        const filtered = allRows.filter((r) => String(r.locationId) === lId && String(r.productId) === pId && String(r.userId) === uId && String(r.supplierId) === sId && String(r.categoryId) === cId);
        fillSelect(brandEl, uniqueOptions(filtered, "brandId", "brandName"), "-- Select Brand --", false);
    }

    async function loadInitialDropdowns() {
        try {
            const res = await fetch("/api/sale/location/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            allRows = Array.isArray(data?.rows) ? data.rows : [];

            fillSelect(locationEl, uniqueOptions(allRows, "locationId", "locationLabel"), "-- Select Location --", false);
            cascadeFromLocation();

            const dates = uniqueOptions(allRows, "saleDate", "saleDate").sort((a, b) => b.value.localeCompare(a.value));
            fillSelect(dateEl, dates, "-- All Dates --", false);
            if (dateEl) dateEl.disabled = false;

            const statuses = uniqueOptions(allRows, "locationStatus", "locationStatus");
            fillSelect(statusEl, statuses, "-- All Status --", false);
            if (statusEl) statusEl.disabled = false;

            if (loadHint) loadHint.textContent = `${allRows.length} sale records loaded`;
        } catch (err) {
            console.error("Failed to load location sale dropdowns:", err);
            if (loadHint) loadHint.textContent = "Init API failed - check Network/Console.";
            if (locationEl) locationEl.disabled = false;
            if (dateEl) dateEl.disabled = false;
            if (statusEl) statusEl.disabled = false;
        }
    }

    function buildFilterParams() {
        const qs = new URLSearchParams();
        if (locationEl?.value) qs.set("locationId", locationEl.value);
        if (productEl?.value) qs.set("productId", productEl.value);
        if (usernameEl?.value) qs.set("userId", usernameEl.value);
        if (supplierEl?.value) qs.set("supplierId", supplierEl.value);
        if (categoryEl?.value) qs.set("categoryId", categoryEl.value);
        if (brandEl?.value) qs.set("brandId", brandEl.value);
        if (dateEl?.value) qs.set("saleDate", dateEl.value);
        if (statusEl?.value) qs.set("status", statusEl.value);
        return qs;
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
            locationName: String(r.locationName ?? r.locationLabel ?? "-"),
            sale: toNum(r.sale),
            purchase: toNum(r.purchaseAmount ?? r.purchase_amount),
            profitLoss: toNum(r.profitLoss ?? r.profit_loss)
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
        if (subtitle) {
            subtitle.textContent = `${normalized.length} location(s) — showing top ${plotRows.length} in graph`;
        }

        canvas.style.minWidth = `${Math.max(680, plotRows.length * 140)}px`;
        if (typeof Chart === "undefined") return;

        const datasets = [];
        if (slChartMode === "both" || slChartMode === "sale") {
            datasets.push({
                label: "Sale Amt (₹)",
                data: plotRows.map((x) => x.sale),
                backgroundColor: "#2563eb"
            });
        }
        if (slChartMode === "both" || slChartMode === "pl") {
            datasets.push({
                label: "Profit / Loss (₹)",
                data: plotRows.map((x) => x.profitLoss),
                backgroundColor: plotRows.map((x) => (x.profitLoss >= 0 ? "#16a34a" : "#dc2626"))
            });
        }

        if (slChart) slChart.destroy();
        slChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: { labels: plotRows.map((x) => x.locationName), datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                scales: {
                    x: { title: { display: true, text: "Location" } },
                    y: { beginAtZero: true, title: { display: true, text: "Amount (₹)" } }
                }
            }
        });
    }

    async function searchSales() {
        mainBody.innerHTML = `<tr><td colspan="4" class="sl-empty">Loading...</td></tr>`;
        try {
            const qs = buildFilterParams();
            const url = qs.toString() ? `/api/sale/location/search?${qs.toString()}` : "/api/sale/location/search";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const rows = await res.json();
            const safeRows = Array.isArray(rows) ? rows : [];
            renderMainTable(safeRows);
            renderLocationGraph(safeRows);
        } catch (err) {
            console.error("Location sale search failed:", err);
            mainBody.innerHTML = `<tr><td colspan="4" class="sl-empty">Failed to load sale data.</td></tr>`;
            renderLocationGraph([]);
        }
    }

    function renderMainTable(rows) {
        if (!rows.length) {
            mainBody.innerHTML = `<tr><td colspan="4" class="sl-empty">No location sale records found.</td></tr>`;
            return;
        }
        mainBody.innerHTML = rows.map((r) => {
            const active = String(r.status).toLowerCase() === "active";
            const locName = r.locationName ?? r.locationLabel ?? "-";
            return `
                <tr data-location-id="${escapeHtml(r.locationId)}">
                    <td style="text-align:center;">
                        <button type="button" class="sl-expand-btn" data-location-id="${escapeHtml(r.locationId)}" title="Show batches">&gt;</button>
                    </td>
                    <td>${escapeHtml(locName)}</td>
                    <td>
                        <a href="javascript:void(0)" class="sl-sale-link"
                           data-location-id="${escapeHtml(r.locationId)}"
                           data-location-name="${escapeHtml(locName)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="sl-badge ${active ? "sl-badge-active" : "sl-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                </tr>`;
        }).join("");
    }

    function openLocationSalePopup({ locationName, rows, fallbackTotalSale }) {
        document.getElementById("slSaleBillModal")?.remove();
        const list = Array.isArray(rows) ? rows : [];
        const totalSale = list.length
            ? list.reduce((s, r) => s + toNum(r.soldAmount ?? r.saleAmount ?? r.sellingPrice), 0)
            : toNum(fallbackTotalSale);

        const rowsHtml = list.length
            ? list.map((r, i) => `
                <tr>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${i + 1}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">
                        <a href="javascript:void(0)" class="sl-popup-batch-link" data-batch-id="${escapeHtml(r.batchId)}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${escapeHtml(r.batchId ?? "-")}</a>
                    </td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(r.productName ?? "-")}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.soldAmount ?? r.saleAmount ?? r.sellingPrice).toFixed(2)}</td>
                </tr>`).join("")
            : `<tr><td colspan="5" style="padding:14px;text-align:center;color:#64748b;">No sale records found for this location.</td></tr>`;

        const backdrop = document.createElement("div");
        backdrop.id = "slSaleBillModal";
        backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;";
        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 18px 40px rgba(0,0,0,0.3);max-height:88vh;display:flex;flex-direction:column;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h3 style="margin:0;font-size:18px;font-weight:700;">Sale — ${escapeHtml(locationName)}</h3>
                    <button type="button" id="slBillCloseTop" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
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
            const bLink = e.target.closest(".sl-popup-batch-link");
            if (!bLink) return;
            close();
            openBatchProductPopup(bLink.dataset.batchId || "");
        });
    }

    async function handleSaleClick(link) {
        const locationId = link.dataset.locationId || "";
        const locationName = link.dataset.locationName || "";
        const fallbackTotalSale = link.dataset.sale || 0;
        if (!locationId) return;

        let rows = [];
        try {
            const qs = buildFilterParams();
            qs.delete("locationId");
            const res = await fetch(`/api/sale/location/${encodeURIComponent(locationId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            if (res.ok) {
                const data = await res.json().catch(() => []);
                rows = Array.isArray(data) ? data : [];
            }
        } catch (err) {
            console.error("Failed to fetch location sale breakdown:", err);
        }
        openLocationSalePopup({ locationName, rows, fallbackTotalSale });
    }

    async function toggleBatchSubTable(btn) {
        const locationId = btn.dataset.locationId;
        const parentRow = btn.closest("tr");
        if (!locationId || !parentRow) return;

        const existingSub = parentRow.nextElementSibling;
        if (existingSub && existingSub.classList.contains("sl-sub-row")) {
            existingSub.remove();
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

        try {
            const qs = buildFilterParams();
            qs.delete("locationId");
            const res = await fetch(`/api/sale/location/${encodeURIComponent(locationId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            const batches = res.ok ? await res.json() : [];

            if (!Array.isArray(batches) || !batches.length) {
                subRow.innerHTML = `<td colspan="4">No batch records found for this location.</td>`;
                return;
            }

            const bodyHtml = batches.map((b) => `
                <tr>
                    <td><a href="javascript:void(0)" class="sl-batch-link" data-batch-id="${escapeHtml(b.batchId)}">${escapeHtml(b.batchId)}</a></td>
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
        modalBody.innerHTML = `<tr><td colspan="14" class="sl-empty">Loading...</td></tr>`;
        modal.style.display = "flex";

        try {
            const res = await fetch(`/api/sale/location/batch/${encodeURIComponent(batchId)}/products`, { credentials: "same-origin" });
            const products = res.ok ? await res.json() : [];
            if (!Array.isArray(products) || !products.length) {
                modalBody.innerHTML = `<tr><td colspan="14" class="sl-empty">No products found for this batch.</td></tr>`;
                return;
            }
            modalBody.innerHTML = products.map((p, idx) => `
                <tr>
                    <td>${idx + 1}</td>
                    <td>${p.qrImageBase64 ? `<img src="${p.qrImageBase64}" class="sl-qr-thumb" alt="${escapeHtml(p.qrCode)}">` : "-"}</td>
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
            modalBody.innerHTML = `<tr><td colspan="14" class="sl-empty">Failed to load product details.</td></tr>`;
        }
    }

    locationEl?.addEventListener("change", cascadeFromLocation);
    productEl?.addEventListener("change", cascadeFromProduct);
    usernameEl?.addEventListener("change", cascadeFromUsername);
    supplierEl?.addEventListener("change", cascadeFromSupplier);
    categoryEl?.addEventListener("change", cascadeFromCategory);

    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        if (locationEl) locationEl.value = "";
        cascadeFromLocation();
        if (dateEl) dateEl.value = "";
        if (statusEl) statusEl.value = "";
        mainBody.innerHTML = `<tr><td colspan="4" class="sl-empty">Select filters and click Search.</td></tr>`;
        renderLocationGraph([]);
    });

    document.querySelectorAll(".sl-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".sl-mode-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            slChartMode = btn.dataset.mode || "both";
            renderLocationGraph(lastSearchRows);
        });
    });

    mainBody?.addEventListener("click", (e) => {
        const saleLink = e.target.closest(".sl-sale-link");
        if (saleLink) { handleSaleClick(saleLink); return; }
        const expBtn = e.target.closest(".sl-expand-btn");
        if (expBtn) { toggleBatchSubTable(expBtn); return; }
        const batchLink = e.target.closest(".sl-batch-link");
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
