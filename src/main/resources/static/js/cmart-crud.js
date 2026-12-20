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
        const k = String(key || "").trim();
        if (!k) return false;

        const lower = k.toLowerCase();
        const standaloneKeys = new Set([
            "username", "username2",
            "supplier", "supplier2",
            "barcode", "qrcode", "barcode2"
        ]);
        if (standaloneKeys.has(lower)) {
            return false; // Standalone routes (/username/*, /suppliers/*, /qrcode/*) handle karein
        }

        const staticPages = new Set([
            "Location", "Category", "Brand",
            "Location2", "Category2", "Brand2"
        ]);
        if (staticPages.has(k)) {
            return true;
        }

        if (window.CmartEntityAddModule && typeof window.CmartEntityAddModule.hasPage === "function") {
            if (window.CmartEntityAddModule.hasPage(k)) return true;
        }

        if (window.CmartReportModule && typeof window.CmartReportModule.hasPage === "function") {
            if (window.CmartReportModule.hasPage(k)) return true;
        }

        return false;
    }
;
})();