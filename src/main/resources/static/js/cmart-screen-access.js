window.CmartScreenAccessModule = (() => {
    function mount(viewPort) {
        const css = `
.sa-wrap { max-width: 980px; margin: 0 auto; }
.sa-card { background: #ffffff; border-radius: 12px; padding: 24px 28px; box-shadow: 0 6px 22px rgba(15, 23, 42, 0.07); margin-bottom: 20px; }
.sa-head { margin-bottom: 18px; border-bottom: 1px solid #e5e7eb; padding-bottom: 12px; }
.sa-head h2 { margin: 0 0 4px; font-size: 21px; color: #111827; }
.sa-head p { margin: 0; font-size: 13px; color: #4b5563; }
.sa-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
@media (max-width: 780px) { .sa-grid { grid-template-columns: 1fr; } }
.sa-field { display: flex; flex-direction: column; gap: 5px; }
.sa-field label { font-size: 12.5px; font-weight: 600; color: #374151; }
.sa-field input, .sa-field select { padding: 9px 11px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13.5px; color: #111827; background: #fff; }
.sa-check { display: flex; align-items: center; gap: 8px; padding-top: 22px; font-size: 13.5px; font-weight: 600; color: #111827; }
.sa-actions { display: flex; gap: 10px; margin-top: 18px; }
.sa-btn { background: #2563eb; color: #fff; border: none; padding: 10px 18px; border-radius: 8px; font-size: 13.5px; font-weight: 600; cursor: pointer; }
.sa-btn:hover { background: #1d4ed8; }
.sa-clr { background: #e5e7eb; color: #111827; border: none; padding: 10px 14px; border-radius: 8px; font-size: 13.5px; font-weight: 600; cursor: pointer; }
.sa-msg { margin-top: 12px; padding: 10px 12px; border-radius: 8px; font-size: 13px; display: none; background: #ecfdf5; color: #065f46; }
.sa-msg.err { background: #fee2e2; color: #991b1b; }
.sa-table-wrap { overflow-x: auto; }
table.sa-table { width: 100%; border-collapse: collapse; font-size: 13px; }
table.sa-table th, table.sa-table td { border-bottom: 1px solid #e5e7eb; padding: 9px 10px; text-align: left; }
table.sa-table th { background: #f8fafc; font-weight: 700; color: #1e293b; }
.sa-toggle { padding: 5px 10px; border-radius: 6px; border: none; font-size: 12px; font-weight: 600; cursor: pointer; }
.sa-allow { background: #dcfce7; color: #166534; }
.sa-deny { background: #fee2e2; color: #991b1b; }
`;

        const html = `
<div class="sa-wrap">
    <div class="sa-card">
        <div class="sa-head">
            <h2>add screen</h2>
            <p>Maintain screen_access permissions by User Type (Super Admin Only)</p>
        </div>
        <form id="saForm">
            <div class="sa-grid">
                <div class="sa-field">
                    <label for="sa_user_type">User Type ID *</label>
                    <select id="sa_user_type" required>
                        <option value="1">1 - Admin</option>
                        <option value="2">2 - mpos</option>
                        <option value="3">3 - Super Admin</option>
                    </select>
                </div>
                <div class="sa-field">
                    <label for="sa_screen_key">Screen Key *</label>
                    <input id="sa_screen_key" type="text" placeholder="e.g. Barcode, SaleProduct, AddScreen" required>
                </div>
                <div class="sa-field">
                    <label for="sa_screen_name">Screen Name *</label>
                    <input id="sa_screen_name" type="text" placeholder="e.g. Create QR Code" required>
                </div>
                <div class="sa-field">
                    <label for="sa_screen_uri">Screen URI *</label>
                    <input id="sa_screen_uri" type="text" placeholder="e.g. /qrcode or /get-product" required>
                </div>
                <div class="sa-field">
                    <label for="sa_api_prefix">API Prefix</label>
                    <input id="sa_api_prefix" type="text" placeholder="e.g. /api/sales">
                </div>
                <div class="sa-check">
                    <input id="sa_is_allowed" type="checkbox" checked>
                    <label for="sa_is_allowed" style="margin:0;">Is Allowed (1)</label>
                </div>
            </div>
            <div class="sa-actions">
                <button type="submit" class="sa-btn">Save Screen Access</button>
                <button type="button" id="sa_clear" class="sa-clr">Clear</button>
            </div>
        </form>
        <div id="sa_msg" class="sa-msg"></div>
    </div>

    <div class="sa-card">
        <div class="sa-head">
            <h2>Configured Screen Access Rules</h2>
            <p>Click status button to toggle Allowed / Blocked directly in screen_access</p>
        </div>
        <div class="sa-table-wrap">
            <table class="sa-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>User Type</th>
                        <th>Screen Key</th>
                        <th>Screen Name</th>
                        <th>Screen URI</th>
                        <th>API Prefix</th>
                        <th>Access</th>
                    </tr>
                </thead>
                <tbody id="sa_tbody"></tbody>
            </table>
        </div>
    </div>
</div>`;

        const js = `
(() => {
    const form = document.getElementById("saForm");
    const clrBtn = document.getElementById("sa_clear");
    const msgEl = document.getElementById("sa_msg");
    const tbody = document.getElementById("sa_tbody");
    const utSel = document.getElementById("sa_user_type");
    const keyInp = document.getElementById("sa_screen_key");
    const nameInp = document.getElementById("sa_screen_name");
    const uriInp = document.getElementById("sa_screen_uri");
    const apiInp = document.getElementById("sa_api_prefix");
    const allowChk = document.getElementById("sa_is_allowed");
    if (!form || !tbody) return;

    const showMsg = (text, isErr = false) => {
        if (!msgEl) return;
        msgEl.style.display = "block";
        msgEl.className = isErr ? "sa-msg err" : "sa-msg";
        msgEl.textContent = text;
    };

    const loadRows = async () => {
        try {
            const res = await fetch("/api/screen-access", { credentials: "same-origin" });
            if (!res.ok) {
                showMsg("Failed to load screen_access (" + res.status + "): " + (await res.text()), true);
                return;
            }
            const rows = await res.json();
            tbody.innerHTML = "";
            (Array.isArray(rows) ? rows : []).forEach((r) => {
                const allowed = Number(r.isAllowed ?? 0) === 1;
                const tr = document.createElement("tr");
                tr.innerHTML =
                    "<td>" + (r.id ?? "") + "</td>" +
                    "<td>" + (r.userType ?? "") + " (" + (r.roleName ?? "") + ")</td>" +
                    "<td>" + (r.screenKey ?? "") + "</td>" +
                    "<td>" + (r.screenName ?? "") + "</td>" +
                    "<td>" + (r.screenUri ?? "") + "</td>" +
                    "<td>" + (r.apiPrefix ?? "-") + "</td>" +
                    "<td><button type='button' class='sa-toggle " + (allowed ? "sa-allow" : "sa-deny") + "'>" +
                    (allowed ? "Allowed (1)" : "Blocked (0)") + "</button></td>";

                tr.querySelector(".sa-toggle").addEventListener("click", async () => {
                    const nextVal = allowed ? 0 : 1;
                    const upd = await fetch("/api/screen-access", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "same-origin",
                        body: JSON.stringify({
                            userType: Number(r.userType),
                            screenKey: r.screenKey,
                            screenName: r.screenName,
                            screenUri: r.screenUri,
                            apiPrefix: r.apiPrefix,
                            isAllowed: nextVal
                        })
                    });
                    if (upd.ok) {
                        showMsg("Updated " + r.screenKey + " for user_type=" + r.userType + " -> " + nextVal);
                        loadRows();
                    } else {
                        showMsg("Update failed (" + upd.status + ")", true);
                    }
                });
                tbody.appendChild(tr);
            });
        } catch (err) {
            showMsg("Error: " + err.message, true);
        }
    };

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            userType: Number(utSel.value),
            screenKey: keyInp.value.trim(),
            screenName: nameInp.value.trim(),
            screenUri: uriInp.value.trim(),
            apiPrefix: apiInp.value.trim() || null,
            isAllowed: allowChk.checked ? 1 : 0
        };
        const res = await fetch("/api/screen-access", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            showMsg("Save failed (" + res.status + "): " + (await res.text()), true);
            return;
        }
        showMsg("Saved screen access for " + payload.screenKey + " (user_type=" + payload.userType + ").");
        loadRows();
    });

    clrBtn.addEventListener("click", () => {
        form.reset();
        allowChk.checked = true;
        if (msgEl) msgEl.style.display = "none";
    });

    loadRows();
})();`;

        window.CmartApi.applyStyles("cmart-screen-access-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { mount };
})();