window.CmartCrudModule = (() => {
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

    async function ensureSubModules() {
        await Promise.all([
            loadScriptOnce("/js/cmart-user.js"),
            loadScriptOnce("/js/cmart-entity-add.js"),
            loadScriptOnce("/js/cmart-report.js")
        ]);
    }

    function hasPage(key) {
        return (
            key === "Username" ||
            Boolean(window.CmartEntityAddModule && window.CmartEntityAddModule.hasPage(key)) ||
            Boolean(window.CmartReportModule && window.CmartReportModule.hasPage(key)) ||
            ["Location", "Category", "Brand", "Barcode2", "Supplier2", "Location2", "Category2", "Brand2", "Username2"].includes(key)
        );
    }

    async function mount(viewPort, key) {
        await ensureSubModules();
        if (key === "Username" && window.CmartUserModule) {
            window.CmartUserModule.mount(viewPort);
        } else if (window.CmartEntityAddModule && window.CmartEntityAddModule.hasPage(key)) {
            window.CmartEntityAddModule.mount(viewPort, key);
        } else if (window.CmartReportModule && window.CmartReportModule.hasPage(key)) {
            window.CmartReportModule.mount(viewPort, key);
        }
    }

    return { hasPage, mount };
})();