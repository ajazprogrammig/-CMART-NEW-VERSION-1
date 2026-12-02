window.CmartReportModule = (() => {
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

    async function ensureReportModules() {
        await Promise.all([
            loadScriptOnce("/js/cmart-sales-report.js"),
            loadScriptOnce("/js/cmart-master-report.js")
        ]);
    }

    function hasPage(key) {
        return (
            Boolean(window.CmartSalesReportModule && window.CmartSalesReportModule.hasPage(key)) ||
            Boolean(window.CmartMasterReportModule && window.CmartMasterReportModule.hasPage(key)) ||
            ["SaleDetails", "ProfitLoss", "StockReport", "ProductDetails", "BatchDetails", "Barcode2", "Supplier2", "Location2", "Category2", "Brand2", "Username2"].includes(key)
        );
    }

    async function mount(viewPort, key) {
        await ensureReportModules();
        if (window.CmartSalesReportModule && window.CmartSalesReportModule.hasPage(key)) {
            window.CmartSalesReportModule.mount(viewPort, key);
        } else if (window.CmartMasterReportModule && window.CmartMasterReportModule.hasPage(key)) {
            window.CmartMasterReportModule.mount(viewPort, key);
        }
    }

    return { hasPage, mount };
})();