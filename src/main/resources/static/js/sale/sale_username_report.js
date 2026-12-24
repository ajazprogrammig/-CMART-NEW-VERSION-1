(() => {
    const productEl = document.getElementById("suProduct");
    const usernameEl = document.getElementById("suUsername");
    const supplierEl = document.getElementById("suSupplier");
    const categoryEl = document.getElementById("suCategory");
    const brandEl = document.getElementById("suBrand");
    const locationEl = document.getElementById("suLocation");
    const dateEl = document.getElementById("suDate");
    const statusEl = document.getElementById("suStatus");

    const searchBtn = document.getElementById("suSearchBtn");
    const resetBtn = document.getElementById("suResetBtn");
    const loadHint = document.getElementById("suLoadHint");
    const mainBody = document.getElementById("suMainBody");

    const modal = document.getElementById("suProductModal");
    const modalTitle = document.getElementById("suModalTitle");
    const modalBody = document.getElementById("suModalBody");
    const closeModalBtn = document.getElementById("suCloseModalBtn");

    let allRows = [];
    let suChart = null;
    let suChartMode = "both"; // "both" | "sale" | "pl"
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

    function cascadeFromUsername() {
        const uId = usernameEl.value;
        resetSelect(productEl, "-- Select Product --");
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!uId) return;
        const filtered = allRows.filter((r) => String(r.userId) === uId);
        fillSelect(productEl, uniqueOptions(filtered, "productId", "productName"), "-- Select Product --", false);
    }

    function cascadeFromProduct() {
        const uId = usernameEl.value;
        const pId = productEl.value;
        resetSelect(supplierEl, "-- Select Supplier --");
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!uId || !pId) return;
        const filtered = allRows.filter((r) => String(r.userId) === uId && String(r.productId) === pId);
        fillSelect(supplierEl, uniqueOptions(filtered, "supplierId", "supplierName"), "-- Select Supplier --", false);
    }

    function cascadeFromSupplier() {
        const uId = usernameEl.value;
        const pId = productEl.value;
        const sId = supplierEl.value;
        resetSelect(categoryEl, "-- Select Category --");
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!uId || !pId || !sId) return;
        const filtered = allRows.filter((r) => String(r.userId) === uId && String(r.productId) === pId && String(r.supplierId) === sId);
        fillSelect(categoryEl, uniqueOptions(filtered, "categoryId", "categoryName"), "-- Select Category --", false);
    }

    function cascadeFromCategory() {
        const uId = usernameEl.value;
        const pId = productEl.value;
        const sId = supplierEl.value;
        const cId = categoryEl.value;
        resetSelect(brandEl, "-- Select Brand --");
        resetSelect(locationEl, "-- Select Location --");
        if (!uId || !pId || !sId || !cId) return;
        const filtered = allRows.filter((r) => String(r.userId) === uId && String(r.productId) === pId && String(r.supplierId) === sId && String(r.categoryId) === cId);
        fillSelect(brandEl, uniqueOptions(filtered, "brandId", "brandName"), "-- Select Brand --", false);
    }

    function cascadeFromBrand() {
        const uId = usernameEl.value;
        const pId = productEl.value;
        const sId = supplierEl.value;
        const cId = categoryEl.value;
        const bId = brandEl.value;
        resetSelect(locationEl, "-- Select Location --");
        if (!uId || !pId || !sId || !cId || !bId) return;
        const filtered = allRows.filter((r) => String(r.userId) === uId && String(r.productId) === pId && String(r.supplierId) === sId && String(r.categoryId) === cId && String(r.brandId) === bId);
        fillSelect(locationEl, uniqueOptions(filtered, "locationId", "locationLabel"), "-- Select Location --", false);
    }

    async function loadInitialDropdowns() {
        try {
            const res = await fetch("/api/sale/username/init", { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json() : {};
            allRows = Array.isArray(data?.rows) ? data.rows : [];

            fillSelect(usernameEl, uniqueOptions(allRows, "userId", "username"), "-- Select Username --", false);
            cascadeFromUsername();

            const dates = uniqueOptions(allRows, "saleDate", "saleDate").sort((a, b) => b.value.localeCompare(a.value));
            fillSelect(dateEl, dates, "-- All Dates --", false);
            if (dateEl) dateEl.disabled = false;

            const statuses = uniqueOptions(allRows, "userStatus", "userStatus");
            fillSelect(statusEl, statuses, "-- All Status --", false);
            if (statusEl) statusEl.disabled = false;

            if (loadHint) loadHint.textContent = `${allRows.length} sale records loaded`;
        } catch (err) {
            console.error("Failed to load username sale dropdowns:", err);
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
            purchase: toNum(r.purchaseAmount ?? r.purchase_amount),
            profitLoss: toNum(r.profitLoss ?? r.profit_loss)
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
        if (subtitle) {
            subtitle.textContent = `${normalized.length} MPOS user(s) — showing top ${plotRows.length} in graph`;
        }

        canvas.style.minWidth = `${Math.max(680, plotRows.length * 110)}px`;
        if (typeof Chart === "undefined") return;

        const datasets = [];
        if (suChartMode === "both" || suChartMode === "sale") {
            datasets.push({
                label: "Sale Amt (₹)",
                data: plotRows.map((x) => x.sale),
                backgroundColor: "#2563eb"
            });
        }
        if (suChartMode === "both" || suChartMode === "pl") {
            datasets.push({
                label: "Profit / Loss (₹)",
                data: plotRows.map((x) => x.profitLoss),
                backgroundColor: plotRows.map((x) => (x.profitLoss >= 0 ? "#16a34a" : "#dc2626"))
            });
        }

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
                    y: { beginAtZero: true, title: { display: true, text: "Amount (₹)" } }
                }
            }
        });
    }

    async function searchSales() {
        mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">Loading...</td></tr>`;
        try {
            const qs = buildFilterParams();
            const url = qs.toString() ? `/api/sale/username/search?${qs.toString()}` : "/api/sale/username/search";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const rows = res.ok ? await res.json() : [];
            const safeRows = Array.isArray(rows) ? rows : [];
            renderMainTable(safeRows);
            renderUsernameGraph(safeRows);
        } catch (err) {
            console.error("Username sale search failed:", err);
            mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">Failed to load sale data.</td></tr>`;
            renderUsernameGraph([]);
        }
    }

    function renderMainTable(rows) {
        if (!rows.length) {
            mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">No username sale records found.</td></tr>`;
            return;
        }
        mainBody.innerHTML = rows.map((r) => {
            const active = String(r.status).toLowerCase() === "active";
            return `
                <tr data-user-id="${escapeHtml(r.userId)}">
                    <td style="text-align:center;">
                        <button type="button" class="su-expand-btn" data-user-id="${escapeHtml(r.userId)}" title="Show batches">&gt;</button>
                    </td>
                    <td>${escapeHtml(r.username)}</td>
                    <td>
                        <a href="javascript:void(0)" class="su-sale-link"
                           data-user-id="${escapeHtml(r.userId)}"
                           data-username="${escapeHtml(r.username)}"
                           data-sale="${escapeHtml(r.sale ?? 0)}"
                           style="color:#2563eb;font-weight:600;text-decoration:underline;">₹${escapeHtml(r.sale ?? 0)}</a>
                    </td>
                    <td><span class="su-badge ${active ? "su-badge-active" : "su-badge-inactive"}">${escapeHtml(r.status)}</span></td>
                </tr>`;
        }).join("");
    }

    usernameEl?.addEventListener("change", cascadeFromUsername);
    productEl?.addEventListener("change", cascadeFromProduct);
    supplierEl?.addEventListener("change", cascadeFromSupplier);
    categoryEl?.addEventListener("change", cascadeFromCategory);
    brandEl?.addEventListener("change", cascadeFromBrand);

    searchBtn?.addEventListener("click", searchSales);
    resetBtn?.addEventListener("click", () => {
        if (usernameEl) usernameEl.value = "";
        cascadeFromUsername();
        if (dateEl) dateEl.value = "";
        if (statusEl) statusEl.value = "";
        mainBody.innerHTML = `<tr><td colspan="4" class="su-empty">Select filters and click Search.</td></tr>`;
        renderUsernameGraph([]);
    });

    document.querySelectorAll(".su-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".su-mode-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            suChartMode = btn.dataset.mode || "both";
            renderUsernameGraph(lastSearchRows);
        });
    });

    closeModalBtn?.addEventListener("click", () => { modal.style.display = "none"; });
    modal?.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });

    loadInitialDropdowns();
})();
