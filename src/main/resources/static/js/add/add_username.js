(() => {
    const LOCATION_DD_ID = "addUsrLocationDd";
    const form = document.getElementById("addUsernameForm");
    const usernameInput = document.getElementById("addUsrName");
    const emailInput = document.getElementById("addUsrEmail");
    const passwordInput = document.getElementById("addUsrPassword");
    const userTypeSelect = document.getElementById("addUsrType");
    const activeCheckbox = document.getElementById("addUsrActive");
    const clearBtn = document.getElementById("addUsrClearBtn");
    const msgBox = document.getElementById("addUsrMsg");

    if (!form) return;

    let locationDropdown = null;

    function showMsg(text, isErr = false) {
        if (!msgBox) return;
        msgBox.style.display = "block";
        msgBox.textContent = text;
        msgBox.className = isErr ? "cmart-add-usr-msg err" : "cmart-add-usr-msg";
    }

    function hideMsg() {
        if (!msgBox) return;
        msgBox.style.display = "none";
        msgBox.textContent = "";
    }

    function formatLocationLabel(loc) {
        const parts = [
            loc.localArea ?? loc.local_area,
            loc.city,
            loc.district,
            loc.state,
            loc.country
        ].map((v) => String(v ?? "").trim()).filter(Boolean);
        const pin = String(loc.pincode ?? "").trim();
        const base = parts.join(" ").trim();
        if (pin) return base ? `${base}-${pin}` : pin;
        return base || String(loc.locationId ?? loc.location_id ?? loc.id ?? "");
    }

    async function loadUserTypes() {
        if (!userTypeSelect) return;
        try {
            const res = await fetch("/api/usertypes", {
                method: "GET",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            });
            if (!res.ok) return;
            const raw = await res.json();
            const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
            const currentVal = userTypeSelect.value;

            userTypeSelect.innerHTML = `<option value="">-- Select User Type --</option>`;
            list.forEach((ut) => {
                const id = ut.id ?? ut.userTypeId ?? ut.user_type_id;
                const label = ut.userType ?? ut.user_type ?? ut.roleName ?? id;
                if (id == null || String(id).trim() === "") return;
                const opt = document.createElement("option");
                opt.value = String(id).trim();
                opt.textContent = String(label ?? id).trim();
                userTypeSelect.appendChild(opt);
            });

            if (currentVal) {
                userTypeSelect.value = currentVal;
            }
        } catch (err) {
            console.error("ADD_USERNAME_USERTYPES_ERROR =>", err);
        }
    }

    async function loadLocations(selectedVal = "") {
        console.log("ADD_USERNAME_LOCATIONS_REQUEST => GET /api/locations");
        try {
            const res = await fetch("/api/locations", {
                method: "GET",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            });
            if (!res.ok) {
                console.warn("Failed to load locations:", res.status);
                return;
            }
            const raw = await res.json();
            console.log("ADD_USERNAME_LOCATIONS_RESPONSE =>", raw);
            const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
            const items = list
                .map((loc) => {
                    const id = loc.locationId ?? loc.location_id ?? loc.id;
                    if (id == null || String(id).trim() === "") return null;
                    return { value: String(id).trim(), label: formatLocationLabel(loc) };
                })
                .filter(Boolean);

            if (!window.CmartDropdown) return;
            if (!locationDropdown) {
                locationDropdown = window.CmartDropdown.create({
                    id: LOCATION_DD_ID,
                    containerId: LOCATION_DD_ID,
                    placeholder: "-- Select Location --",
                    searchPlaceholder: "Search location...",
                    items,
                    selectedValue: selectedVal
                });
            } else {
                locationDropdown.reload(items, selectedVal);
            }
        } catch (err) {
            console.error("ADD_USERNAME_LOCATIONS_ERROR =>", err);
        }
    }

    clearBtn?.addEventListener("click", () => {
        hideMsg();
        form.reset();
        if (activeCheckbox) activeCheckbox.checked = true;
        locationDropdown?.setValue("", true);
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        hideMsg();

        const username = (usernameInput?.value || "").trim();
        const emailId = (emailInput?.value || "").trim();
        const password = (passwordInput?.value || "").trim();
        const userTypeId = (userTypeSelect?.value || "").trim();
        const isActive = activeCheckbox?.checked ? 1 : 0;
        const selectedLocId = locationDropdown ? locationDropdown.getValue() : "";

        const errors = [];
        if (!username || username.length < 2) errors.push("• Username is required (min 2 chars).");
        if (!emailId || !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(emailId)) errors.push("• Valid Email ID is required.");
        if (!password || password.length < 4) errors.push("• Password is required (min 4 chars).");
        if (!userTypeId) errors.push("• User Type is required.");
        if (!selectedLocId) errors.push("• Location is required.");

        if (errors.length > 0) {
            showMsg(errors.join("\n"), true);
            return;
        }

        const payload = {
            username,
            emailId,
            password,
            userTypeId: Number(userTypeId),
            isActive,
            locationId: Number(selectedLocId)
        };

        console.log("ADD_USERNAME_REQUEST_PAYLOAD =>", payload);
        try {
            const res = await fetch("/api/users", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify(payload)
            });
            const rawText = await res.text();
            let data = {};
            try {
                data = rawText ? JSON.parse(rawText) : {};
            } catch (_) {
                data = { message: rawText };
            }
            console.log("ADD_USERNAME_SERVER_RESPONSE (status " + res.status + ") =>", data);

            if (!res.ok || data.success === false) {
                const errMsg = typeof data === "string"
                    ? data
                    : (data.message || data.error || rawText || "Failed to save user.");
                showMsg(errMsg, true);
                return;
            }

            showMsg("User saved successfully.", false);
            form.reset();
            if (activeCheckbox) activeCheckbox.checked = true;
            locationDropdown?.setValue("", true);
        } catch (err) {
            console.error("ADD_USERNAME_ERROR =>", err);
            showMsg("Network error while saving user.", true);
        }
    });

    window.reloadAddUsernameLocations = (selectedVal = "") => loadLocations(selectedVal);
    loadUserTypes();
    loadLocations();
})();
