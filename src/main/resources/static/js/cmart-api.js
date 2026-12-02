window.CmartApi = (() => {
    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    async function requestJson(url, options = {}) {
        const res = await fetch(url, {
            credentials: "same-origin",
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        });
        return res;
    }

    async function checkSession() {
        try {
            const res = await fetch("/api/auth/session", {
                method: "GET",
                credentials: "same-origin"
            });
            if (res.status === 401) {
                window.location.href = "/";
                return null;
            }
            if (res.ok) {
                return await res.json();
            }
        } catch (_) {}
        return null;
    }

    async function logout() {
        try {
            await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "same-origin"
            });
        } catch (_) {}
        window.location.href = "/";
    }

    function applyStyles(styleId, cssText) {
        let styleEl = document.getElementById(styleId);
        if (!styleEl) {
            styleEl = document.createElement("style");
            styleEl.id = styleId;
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = cssText;
    }

    function mountHtmlAndScript(viewPort, htmlText, scriptText) {
        if (!viewPort) return;
        viewPort.innerHTML = htmlText;

        const oldScript = document.getElementById("cmart-module-script");
        if (oldScript) oldScript.remove();

        const scriptEl = document.createElement("script");
        scriptEl.id = "cmart-module-script";
        scriptEl.textContent = scriptText;
        document.body.appendChild(scriptEl);
    }

    return {
        escapeHtml,
        requestJson,
        checkSession,
        logout,
        applyStyles,
        mountHtmlAndScript
    };
})();