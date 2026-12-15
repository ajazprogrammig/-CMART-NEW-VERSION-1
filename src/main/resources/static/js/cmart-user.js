window.CmartUserModule = (() => {
    function mount(viewPort) {
        const css = `
.usr-wrap { max-width: 720px; margin: 0 auto; }
.usr-card { background: #ffffff; border-radius: 12px; padding: 28px 32px; box-shadow: 0 6px 22px rgba(15, 23, 42, 0.07); }
.usr-head { margin-bottom: 22px; border-bottom: 1px solid #e5e7eb; padding-bottom: 12px; }
.usr-head h2 { margin: 0 0 4px; font-size: 22px; color: #111827; }
.usr-head p { margin: 0; font-size: 13px; color: #4b5563; }
.usr-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
@media (max-width: 680px) { .usr-grid { grid-template-columns: 1fr; } }
.usr-field { display: flex; flex-direction: column; gap: 6px; }
.usr-field label { font-size: 13px; font-weight: 600; color: #374151; }
.usr-field input,
.usr-field select { padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; background: #ffffff; color: #111827; }
.usr-field input:focus,
.usr-field select:focus { outline: none; border-color: #2563eb; background: #ffffff; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12); }
.usr-check { display: flex; align-items: center; gap: 8px; padding-top: 24px; font-size: 14px; font-weight: 600; color: #1f2937; }
.usr-actions { display: flex; gap: 10px; margin-top: 24px; }
.usr-btn { background: #2563eb; color: #ffffff; border: none; padding: 11px 20px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; }
.usr-btn:hover { background: #1d4ed8; }
.usr-clr { background: #e5e7eb; color: #111827; border: none; padding: 11px 16px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; }
.usr-msg { margin-top: 14px; padding: 10px 14px; border-radius: 8px; font-size: 13px; background: #ecfdf5; color: #065f46; display: none; word-break: break-word; }
.usr-msg.err { background: #fee2e2; color: #991b1b; }
`;

        const html = `
<div class="usr-wrap">
    <div class="usr-card">
        <div class="usr-head">
            <h2>Add Login User</h2>
            <p>Create login credentials for C-Mart</p>
        </div>
        <form id="usrForm" autocomplete="off">
            <input type="text" name="prevent_autofill_user" autocomplete="username" tabindex="-1" aria-hidden="true" style="position:fixed;left:-9999px;opacity:0;pointer-events:none;">
            <input type="password" name="prevent_autofill_pass" autocomplete="current-password" tabindex="-1" aria-hidden="true" style="position:fixed;left:-9999px;opacity:0;pointer-events:none;">
            <div class="usr-grid">
                <div class="usr-field">
                    <label for="u_username">Username *</label>
                    <input id="u_username" name="cmart_new_username" type="text" placeholder="Enter username" autocomplete="off" required>
                </div>
                <div class="usr-field">
                    <label for="u_email">Email ID *</label>
                    <input id="u_email" name="cmart_new_email" type="email" placeholder="name@example.com" autocomplete="off" required>
                </div>
                <div class="usr-field">
                    <label for="u_password">Password *</label>
                    <input id="u_password" name="cmart_new_password" type="password" placeholder="Enter password" autocomplete="new-password" required>
                </div>
                <div class="usr-field">
                    <label for="u_usertype">User Type *</label>
                    <select id="u_usertype" name="userTypeId" required>
                        <option value="">-- Select User Type --</option>
                    </select>
                </div>
                <div class="usr-check">
                    <input id="u_active" type="checkbox" checked>
                    <label for="u_active" style="margin:0;">Active</label>
                </div>
            </div>
            <div class="usr-actions">
                <button type="submit" class="usr-btn">Save User</button>
                <button type="button" id="u_clear" class="usr-clr">Clear</button>
            </div>
        </form>
        <div id="u_msg" class="usr-msg"></div>
    </div>
</div>`;

        const js = `
(() => {
    const initUserForm = () => {
        const f = document.getElementById("usrForm");
        const clr = document.getElementById("u_clear");
        const m = document.getElementById("u_msg");
        const uInp = document.getElementById("u_username");
        const eInp = document.getElementById("u_email");
        const pInp = document.getElementById("u_password");
        const tSel = document.getElementById("u_usertype");
        const aInp = document.getElementById("u_active");
        if (!f || !m || !uInp || !eInp || !pInp || !tSel) return false;
        if (f.dataset.cmartUserBound === "true") return true;
        f.dataset.cmartUserBound = "true";

        const showMsg = (txt, isErr = false) => {
            m.style.display = "block";
            m.className = isErr ? "usr-msg err" : "usr-msg";
            m.textContent = txt;
        };

        const populateUserTypesFromDb = (items) => {
            if (!Array.isArray(items) || items.length === 0) return;
            const prevVal = tSel.value;
            tSel.innerHTML = '<option value="">-- Select User Type --</option>';

            items
                .filter((item) => Number(item.status ?? 1) === 1)
                .forEach((item) => {
                    const id = item.id ?? item.userTypeId ?? item.user_type_id;
                    const label = String(item.userType ?? item.user_type ?? item.name ?? "").trim();
                    if (id === undefined || id === null || !label) return;

                    const opt = document.createElement("option");
                    opt.value = String(id);
                    opt.id = String(id);
                    opt.dataset.userType = label;
                    opt.textContent = label;
                    tSel.appendChild(opt);
                });

            if (prevVal && Array.from(tSel.options).some((o) => o.value === prevVal)) {
                tSel.value = prevVal;
            }
        };

        const loadUserTypes = async () => {
            try {
                const res = await fetch("/api/usertypes", {
                    method: "GET",
                    headers: { "Accept": "application/json" },
                    credentials: "same-origin"
                });
                if (!res || !res.ok) {
                    showMsg("Unable to load user types (" + (res ? res.status : "error") + ").", true);
                    return;
                }
                const json = await res.json();
                const list = Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);
                populateUserTypesFromDb(list);
            } catch (err) {
                showMsg("Error loading user types: " + err.message, true);
            }
        };

        loadUserTypes();

        let userTouched = false;
        [uInp, eInp, pInp].forEach((el) => {
            el.addEventListener("keydown", () => { userTouched = true; });
            el.addEventListener("input", (ev) => {
                if (ev.isTrusted && !userTouched && el.value) {
                    el.value = "";
                }
            });
        });

        function clearAutofillClean() {
            if (userTouched) return;
            uInp.value = "";
            eInp.value = "";
            pInp.value = "";
        }

        clearAutofillClean();
        setTimeout(clearAutofillClean, 80);
        setTimeout(clearAutofillClean, 300);

        clr.addEventListener("click", () => {
            userTouched = false;
            f.reset();
            uInp.value = "";
            eInp.value = "";
            pInp.value = "";
            tSel.value = "";
            if (aInp) aInp.checked = true;
            m.style.display = "none";
        });

        f.addEventListener("submit", async (e) => {
            e.preventDefault();
            const username = uInp.value.trim();
            const emailId = eInp.value.trim();
            const password = pInp.value;
            const selectedOpt = tSel.options[tSel.selectedIndex];
            const userTypeId = tSel.value ? Number(tSel.value) : null;
            const userTypeName = selectedOpt ? (selectedOpt.dataset.userType || selectedOpt.textContent.trim()) : "";
            const isActive = aInp && aInp.checked ? 1 : 0;

            if (!userTypeId) {
                showMsg("Please select a User Type.", true);
                tSel.focus();
                return;
            }

            try {
                const r = await window.CmartApi.requestJson("/api/users", {
                    method: "POST",
                    body: JSON.stringify({
                        username,
                        emailId,
                        password,
                        user_type: userTypeId,
                        isActive
                    })
                });
                if (!r.ok) {
                    showMsg("Failed (" + r.status + "): " + (await r.text()), true);
                    return;
                }
                const saved = await r.json();
                showMsg("Login user created: " + (saved.username || username) + " (ID: " + (saved.userid ?? "-") + ")", false);
                userTouched = false;
                f.reset();
                uInp.value = "";
                eInp.value = "";
                pInp.value = "";
                tSel.value = "";
                if (aInp) aInp.checked = true;
            } catch (err) {
                showMsg("Network error: " + err.message, true);
            }
        });

        return true;
    };

    if (!initUserForm()) {
        requestAnimationFrame(() => initUserForm());
        setTimeout(() => initUserForm(), 100);
    }
})();`;

        window.CmartApi.applyStyles("cmart-user-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { mount };
})();
