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
    let pricingChart = null;
    let chartMode = "all"; // "all" | "amount" | "percent"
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

        const selText = usernameEl?.selectedOptions?.[0]?.textContent?.trim() || "";
        if (selText && !selText.startsWith("--")) return selText;
        return "-";
    }

    function cascadeFromProduct() {
        const pId = productEl.value;
        resetSelect(usernameEl, "-- Select Username --");
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!pId) return;
        const filtered = allRows.filter((r) => String(r.productId) === pId);
        fillSelect(usernameEl, uniqueOptions(filtered, "userId", "username"), "-- Select Username --", false);
    }

    function cascadeFromUsername() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!pId || !uId) return;
        const filtered = allRows.filter((r) => String(r.productId) === pId && String(r.userId) === uId);
        fillSelect(supplierEl, uniqueOptions(filtered, "supplierId", "supplierName"), "-- Select Supplier --", false);
    }

    function cascadeFromSupplier() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        const sId = supplierEl.value;
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!pId || !uId || !sId) return;
        const filtered = allRows.filter((r) => String(r.productId) === pId && String(r.userId) === uId && String(r.supplierId) === sId);
        fillSelect(categoryEl, uniqueOptions(filtered, "categoryId", "categoryName"), "-- Select Category --", false);
    }

    function cascadeFromCategory() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        const sId = supplierEl.value;
        const cId = categoryEl.value;
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!pId || !uId || !sId || !cId) return;
        const filtered = allRows.filter((r) => String(r.productId) === pId && String(r.userId) === uId && String(r.supplierId) === sId && String(r.categoryId) === cId);
        fillSelect(brandEl, uniqueOptions(filtered, "brandId", "brandName"), "-- Select Brand --", false);
    }

    function cascadeFromBrand() {
        const pId = productEl.value;
        const uId = usernameEl.value;
        const sId = supplierEl.value;
        const cId = categoryEl.value;
        const bId = brandEl.value;
        resetSelect(locationEl, "-- Select Location --");
        if (!pId || !uId || !sId || !cId || !bId) return;
        const filtered = allRows.filter((r) => String(r.productId) === pId && String(r.userId) === uId && String(r.supplierId) === sId && String(r.categoryId) === cId && String(r.brandId) === bId);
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
            cascadeFromProduct();

            const dates = uniqueOptions(allRows, "saleDate", "saleDate").sort((a, b) => b.value.localeCompare(a.value));
            fillSelect(dateEl, dates, "-- All Dates --", false);
            if (dateEl) dateEl.disabled = false;

            const statuses = uniqueOptions(allRows, "productStatus", "productStatus");
            fillSelect(statusEl, statuses, "-- All Status --", false);
            if (statusEl) statusEl.disabled = false;

            if (loadHint) loadHint.textContent = `${allRows.length} sale records loaded`;
        } catch (err) {
            console.error("Failed to load sale dropdowns:", err);
            if (loadHint) loadHint.textContent = "Failed to load dropdown data.";
        }
    }

    function buildFilterParams() {
        const qs = new URLSearchParams();
        if (productEl?.value) qs.set("productId", productEl.value);
        if (usernameEl?.value) qs.set("userId", usernameEl.value);
        if (supplierEl?.value) qs.set("supplierId", supplierEl.value);
        if (categoryEl?.value) qs.set("categoryId", categoryEl.value);
        if (brandEl?.value) qs.set("brandId", brandEl.value);
        if (locationEl?.value) qs.set("locationId", locationEl.value);
        if (dateEl?.value) qs.set("saleDate", dateEl.value);
        if (statusEl?.value) qs.set("status", statusEl.value);
        return qs;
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

        const normalizedAll = list.map((r) => {
            const totalPurchase = toNum(r.purchaseAmount ?? r.purchase_amount ?? r.purchasePrice);
            const avgPurchase = toNum(r.avgPurchaseAmount ?? totalPurchase);
            const mrp = toNum(r.mrp);
            const sale = toNum(r.sale ?? r.saleAmount ?? r.sale_amount);
            const batchAmt = toNum(r.batchAmount ?? r.batch_amount ?? r.sellingPrice);
            const profitLoss = (r.profitLoss !== undefined || r.profit_loss !== undefined)
                ? toNum(r.profitLoss ?? r.profit_loss)
                : 0;
            const profitPct = toNum(r.profitPercent ?? r.profit_percent);
            const discMrp = toNum(r.discountPercent ?? r.discount_percent);
            const discBatch = toNum(r.discountPercentOnBatch ?? r.discount_percent_on_batch);
            return {
                label: String(r.productName ?? "-"),
                avgPurchase,
                totalPurchase,
                mrp,
                sale,
                batchAmt,
                profitLoss,
                profitPct,
                discMrp,
                discBatch
            };
        });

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
        if (subtitle) {
            subtitle.textContent = `${normalizedAll.length} product(s) found — showing top ${plotRows.length} in graph`;
        }

        if (wrap) {
            wrap.style.overflowX = "auto";
            canvas.style.minWidth = `${Math.max(720, plotRows.length * 130)}px`;
        }

        if (typeof Chart === "undefined") return;

        const amountDatasets = [
            { label: "Avg Purchase (₹)", data: plotRows.map((x) => x.avgPurchase), backgroundColor: "#475569", yAxisID: "yAmt" },
            { label: "MRP (₹)", data: plotRows.map((x) => x.mrp), backgroundColor: "#2563eb", yAxisID: "yAmt" },
            { label: "Sale Amount (₹)", data: plotRows.map((x) => x.sale), backgroundColor: "#16a34a", yAxisID: "yAmt" },
            { label: "Batch Amt / Item (₹)", data: plotRows.map((x) => x.batchAmt), backgroundColor: "#4f46e5", yAxisID: "yAmt" },
            {
                label: "Profit / Loss (₹)",
                data: plotRows.map((x) => x.profitLoss),
                backgroundColor: plotRows.map((x) => (x.profitLoss >= 0 ? "#0ea5e9" : "#dc2626")),
                yAxisID: "yAmt"
            }
        ];

        const percentDatasets = [
            { label: "Profit (%)", data: plotRows.map((x) => x.profitPct), backgroundColor: "#f59e0b", yAxisID: "yPct" },
            { label: "Discount (%) On MRP", data: plotRows.map((x) => x.discMrp), backgroundColor: "#ec4899", yAxisID: "yPct" },
            { label: "Discount (%) On Batch", data: plotRows.map((x) => x.discBatch), backgroundColor: "#fb7185", yAxisID: "yPct" }
        ];

        const datasets =
            chartMode === "amount" ? amountDatasets :
            chartMode === "percent" ? percentDatasets :
            [...amountDatasets, ...percentDatasets];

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
                        display: chartMode !== "percent",
                        position: "left",
                        beginAtZero: true,
                        title: { display: true, text: "Amount / Profit-Loss (₹)" }
                    },
                    yPct: {
                        display: chartMode !== "amount",
                        position: "right",
                        beginAtZero: true,
                        suggestedMax: 100,
                        grid: { drawOnChartArea: chartMode === "percent" },
                        title: { display: true, text: "Percentage (%)" }
                    }
                }
            }
        });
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
            const safeRows = Array.isArray(rows) ? rows : [];
            renderMainTable(safeRows);
            renderSearchGraph(safeRows);
        } catch (err) {
            console.error("Search failed:", err);
            mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Failed to load sale data.</td></tr>`;
            renderSearchGraph([]);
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

    function openBillDetailPopup(bill, fallbackProductName = "") {
        document.getElementById("spBillDetailModal")?.remove();
        const items = Array.isArray(bill?.items) && bill.items.length ? bill.items : [bill];
        const billNo = bill?.billNo ?? 1;
        const username = resolveUsernameForBatch(bill);
        const totalSale = items.reduce((s, it) => s + toNum(it.saleAmount ?? it.sale_amount ?? it.soldAmount ?? it.sellingPrice), 0);
        const totalBatchAmt = items.reduce((s, it) => s + toNum(it.batchAmount ?? it.batch_amount ?? it.sellingPrice), 0);

        const itemsHtml = items.map((it, idx) => `
            <tr>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${idx + 1}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(it.productName ?? it.product_name ?? fallbackProductName)}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(it.batchId ?? it.batch_id ?? "-")}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(it.mrp).toFixed(2)}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(it.saleAmount ?? it.sale_amount ?? it.soldAmount ?? it.sellingPrice).toFixed(2)}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(it.batchAmount ?? it.batch_amount ?? it.sellingPrice).toFixed(2)}</td>
            </tr>
        `).join("");

        const backdrop = document.createElement("div");
        backdrop.id = "spBillDetailModal";
        backdrop.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.65);display:flex;align-items:center;justify-content:center;z-index:100000;padding:16px;";
        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:820px;border-radius:10px;padding:20px;box-shadow:0 20px 45px rgba(0,0,0,0.35);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <div>
                        <h3 style="margin:0;font-size:18px;font-weight:700;">Bill Details — Bill #${escapeHtml(billNo)}</h3>
                        <div style="font-size:12.5px;color:#475569;">Username: ${escapeHtml(username)}</div>
                    </div>
                    <button type="button" id="spBillDetailClose" style="border:none;background:#e2e8f0;color:#0f172a;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
                </div>
                <div style="overflow:auto;border:1px solid #cbd5e1;border-radius:8px;">
                    <table style="width:100%;border-collapse:collapse;font-size:13px;">
                        <thead style="background:#0f172a;color:#fff;">
                            <tr>
                                <th style="padding:9px;text-align:left;">#</th>
                                <th style="padding:9px;text-align:left;">Product Name</th>
                                <th style="padding:9px;text-align:left;">Batch ID</th>
                                <th style="padding:9px;text-align:right;">MRP</th>
                                <th style="padding:9px;text-align:right;">Sale Amt</th>
                                <th style="padding:9px;text-align:right;">Batch Amt (Per Item)</th>
                            </tr>
                        </thead>
                        <tbody>${itemsHtml}</tbody>
                        <tfoot style="background:#f1f5f9;font-weight:700;">
                            <tr>
                                <td colspan="4" style="padding:10px;text-align:right;">Total</td>
                                <td style="padding:10px;text-align:right;">₹${totalSale.toFixed(2)}</td>
                                <td style="padding:10px;text-align:right;">₹${totalBatchAmt.toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">
                    <button type="button" id="spPrintSingleBillBtn" style="background:#16a34a;color:#fff;border:none;border-radius:6px;padding:9px 18px;font-weight:600;cursor:pointer;">Print Bill</button>
                    <button type="button" id="spBillDetailCloseBottom" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        const close = () => backdrop.remove();
        backdrop.querySelector("#spBillDetailClose")?.addEventListener("click", close);
        backdrop.querySelector("#spBillDetailCloseBottom")?.addEventListener("click", close);
        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
        backdrop.querySelector("#spPrintSingleBillBtn")?.addEventListener("click", () => {
            const win = window.open("", "_blank", "width=820,height=680");
            if (!win) return;
            win.document.write(`<!DOCTYPE html><html><head><title>Bill ${escapeHtml(billNo)}</title></head><body><h3>Bill #${escapeHtml(billNo)}</h3><script>window.onload=()=>window.print();<\/script></body></html>`);
            win.document.close();
        });
    }

    function openSaleBillPopup({ productName, productId = "", rows, fallbackTotalSale }) {
        document.getElementById("spSaleBillModal")?.remove();
        const list = Array.isArray(rows) ? rows : [];
        const totalSale = list.length
            ? list.reduce((s, r) => s + toNum(r.saleAmount ?? r.sale_amount ?? r.soldAmount ?? r.sellingPrice), 0)
            : toNum(fallbackTotalSale);

        const rowsHtml = list.length
            ? list.map((r, i) => `
                <tr>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;"><a href="javascript:void(0)" class="sp-bill-link" data-idx="${i}" style="color:#2563eb;font-weight:700;text-decoration:underline;">${i + 1}</a></td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(resolveUsernameForBatch(r, productId))}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(r.productName ?? r.product_name ?? productName ?? "-")}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.mrp).toFixed(2)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${toNum(r.saleAmount ?? r.sale_amount ?? r.soldAmount ?? r.sellingPrice).toFixed(2)}</td>
                </tr>`).join("")
            : `<tr><td colspan="5" style="padding:14px;text-align:center;color:#64748b;">No bill records found for this product.</td></tr>`;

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
            const link = e.target.closest(".sp-bill-link");
            if (!link) return;
            const bill = list[Number(link.dataset.idx)];
            if (bill) openBillDetailPopup({ ...bill, billNo: Number(link.dataset.idx) + 1 }, productName);
        });
    }

    async function handleSaleClick(link) {
        const productId = link.dataset.productId || "";
        const productName = link.dataset.productName || "";
        const fallbackTotalSale = link.dataset.sale || 0;
        if (!productId) return;

        let rows = [];
        try {
            const qs = buildFilterParams();
            qs.delete("productId");
            const res = await fetch(`/api/sale/product/${encodeURIComponent(productId)}/bills${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
            if (res.ok) {
                const data = await res.json().catch(() => []);
                rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            }
        } catch (err) {
            console.error("Failed to fetch sale bills:", err);
        }

        if (!rows.length) {
            try {
                const qs = buildFilterParams();
                qs.delete("productId");
                const bRes = await fetch(`/api/sale/product/${encodeURIComponent(productId)}/batches${qs.toString() ? "?" + qs.toString() : ""}`, { credentials: "same-origin" });
                if (bRes.ok) {
                    const batches = await bRes.json().catch(() => []);
                    if (Array.isArray(batches)) {
                        rows = batches.map((b, i) => ({
                            billNo: i + 1,
                            username: resolveUsernameForBatch(b, productId),
                            productName,
                            batchId: b.batchId,
                            mrp: b.mrp,
                            saleAmount: b.soldAmount ?? b.sellingPrice,
                            batchAmount: b.sellingPrice
                        }));
                    }
                }
            } catch (_) {}
        }

        openSaleBillPopup({ productName, productId, rows, fallbackTotalSale });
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
                            <th>Batch ID</th><th>Supplier</th><th>Invoice No</th><th>Purchase Date</th>
                            <th>Mfg Date</th><th>Expiry Date</th><th>Purchase Price</th><th>MRP</th>
                            <th>Selling Price</th><th>Qty Received</th><th>Qty Available</th><th>Sold Qty</th>
                            <th>Sold Amount</th><th>Status</th>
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

    productEl?.addEventListener("change", cascadeFromProduct);
    usernameEl?.addEventListener("change", cascadeFromUsername);
    supplierEl?.addEventListener("change", cascadeFromSupplier);
    categoryEl?.addEventListener("change", cascadeFromCategory);
    brandEl?.addEventListener("change", cascadeFromBrand);

    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        if (productEl) productEl.value = "";
        cascadeFromProduct();
        if (dateEl) dateEl.value = "";
        if (statusEl) statusEl.value = "";
        mainBody.innerHTML = `<tr><td colspan="4" class="sp-empty">Select filters and click Search.</td></tr>`;
        renderSearchGraph([]);
    });

    document.querySelectorAll(".sp-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".sp-mode-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            chartMode = btn.dataset.mode || "all";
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

    closeModalBtn?.addEventListener("click", () => { modal.style.display = "none"; });
    modal?.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });

    const logoutBtn = document.getElementById("spLogoutBtn") || document.getElementById("logoutBtn");
    logoutBtn?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });

    loadInitialDropdowns();
})();