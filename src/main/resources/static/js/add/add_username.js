(() => {
    const addForm = document.getElementById("usrAddForm");
    const nameInput = document.getElementById("usrNameInput");
    const emailInput = document.getElementById("usrEmailInput");
    const passwordInput = document.getElementById("usrPasswordInput");
    const typeSelect = document.getElementById("usrTypeSelect");
    const locationSelect = document.getElementById("usrLocationSelect");
    const statusSelect = document.getElementById("usrStatusSelect");
    const clearBtn = document.getElementById("usrClearBtn");
    const msgEl = document.getElementById("usrMsg");

    function showMsg(text, isError = false) {
        if (!msgEl) return;
        msgEl.style.display = "block";
        msgEl.classList.toggle("err", !!isError);
        msgEl.textContent = text;
    }

    async function parseJsonSafe(res) {
        const rawText = await res.text().catch(() => "");
        if (!rawText) return {};
        try {
            return JSON.parse(rawText);
        } catch (_) {
            return { message: rawText };
        }
    }

    function populateSelects(types, locations) {
        if (typeSelect) {
            typeSelect.innerHTML = types.length
                ? types.map((t) => `<option value="${t.id}">${t.userType}</option>`).join("")
                : `<option value="1">Admin</option><option value="2">mpos</option><option value="3">Super Admin</option>`;
        }
        if (locationSelect) {
            locationSelect.innerHTML = locations.length
                ? locations.map((l) => {
                    const id = l.locationId ?? l.location_id ?? "";
                    const label = [l.localArea, l.city, l.state, l.pincode].filter(Boolean).join(", ") || `Location #${id}`;
                    return `<option value="${id}">${label}</option>`;
                }).join("")
                : `<option value="1">Location #1</option>`;
        }
    }

    async function loadLookups() {
        let types = [];
        let locations = [];
        try {
            const [typesRes, locsRes] = await Promise.all([
                fetch("/api/usertypes", { credentials: "same-origin" }),
                fetch("/api/locations", { credentials: "same-origin" })
            ]);
            if (typesRes.ok) {
                const tData = await parseJsonSafe(typesRes);
                types = Array.isArray(tData) ? tData : (Array.isArray(tData?.data) ? tData.data : []);
            }
            if (locsRes.ok) {
                const lData = await parseJsonSafe(locsRes);
                locations = Array.isArray(lData) ? lData : (Array.isArray(lData?.data) ? lData.data : []);
            }
        } catch (_) {
        }
        populateSelects(types, locations);
    }

    if (addForm) {
        addForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const username = nameInput ? nameInput.value.trim() : "";
            const emailId = emailInput ? emailInput.value.trim() : "";
            const password = passwordInput ? passwordInput.value : "";

            if (!emailId || !password) {
                showMsg("Email ID and Password are required.", true);
                return;
            }

            const payload = {
                username: username,
                emailId: emailId,
                password: password,
                passwordHash: password,
                userType: Number(typeSelect ? typeSelect.value : 1) || 1,
                userTypeId: Number(typeSelect ? typeSelect.value : 1) || 1,
                locationId: Number(locationSelect ? locationSelect.value : 1) || 1,
                isActive: Number(statusSelect ? statusSelect.value : 1)
            };

            try {
                const res = await fetch("/api/users", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify(payload)
                });
                const data = await parseJsonSafe(res);
                if (!res.ok) {
                    showMsg(data.message || data.error || `Failed to save user (HTTP ${res.status}).`, true);
                    return;
                }
                showMsg(`User saved (${data.username || username || emailId}).`);
                if (nameInput) nameInput.value = "";
                if (emailInput) emailInput.value = "";
                if (passwordInput) passwordInput.value = "";
                if (statusSelect) statusSelect.value = "1";
            } catch (err) {
                showMsg((err && err.message) || "Network error while saving user.", true);
            }
        });
    }

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (emailInput) emailInput.value = "";
        if (passwordInput) passwordInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    loadLookups();
})();
