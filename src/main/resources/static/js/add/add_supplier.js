(() => {
    const LOCATION_DD_ID = "addSupLocationDd";
    const form = document.getElementById("addSupplierForm");
    const nameInput = document.getElementById("addSupName");
    const contactInput = document.getElementById("addSupContact");
    const mobileInput = document.getElementById("addSupMobile");
    const emailInput = document.getElementById("addSupEmail");
    const clearBtn = document.getElementById("addSupClearBtn");
    const msgBox = document.getElementById("addSupMsg");

    if (!form) return;

    let locationDropdown = null;

    function showMsg(text, isErr = false) {
        if (!msgBox) return;
        msgBox.style.display = "block";
        msgBox.textContent = text;
        msgBox.style.background = isErr ? "#fef2f2" : "#ecfdf5";
        msgBox.style.color = isErr ? "#b91c1c" : "#065f46";
        msgBox.style.border = isErr ? "1px solid #fecaca" : "1px solid #a7f3d0";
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

    async function loadLocations(selectedVal = "") {
        try {
            const res = await fetch("/api/locations", {
                method: "GET",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            });
            if (!res.ok) return;
            const raw = await res.json();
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
            console.error("Error loading locations:", err);
        }
    }

    mobileInput?.addEventListener("input", () => {
        mobileInput.value = mobileInput.value.replace(/\D/g, "").slice(0, 10);
    });

    clearBtn?.addEventListener("click", () => {
        hideMsg();
        form.reset();
        locationDropdown?.setValue("", true);
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        hideMsg();

        const selectedLocId = locationDropdown ? locationDropdown.getValue() : "";
        const payload = {
            supplierName: (nameInput?.value || "").trim(),
            contactPerson: (contactInput?.value || "").trim() || null,
            mobile: (mobileInput?.value || "").trim() || null,
            email: (emailInput?.value || "").trim() || null,
            locationId: selectedLocId ? Number(selectedLocId) : null
        };

        try {
            const res = await fetch("/api/suppliers", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.success === false) {
                showMsg(data.message || "Failed to save supplier.", true);
                return;
            }
            showMsg("Supplier saved successfully.", false);
            form.reset();
            locationDropdown?.setValue("", true);
        } catch (err) {
            console.error("Save supplier error:", err);
            showMsg("Network error while saving supplier.", true);
        }
    });

    window.reloadAddSupplierLocations = (selectedVal = "") => loadLocations(selectedVal);
    loadLocations();
})();
