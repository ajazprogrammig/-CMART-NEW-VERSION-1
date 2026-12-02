document.addEventListener("DOMContentLoaded", async () => {
    const categorySelect = document.getElementById("categorySelect");
    const categoryCustomInput = document.getElementById("categoryCustomInput");
    const categoryCodeBadge = document.getElementById("categoryCodeBadge");

    const brandSelect = document.getElementById("brandSelect");
    const brandCustomInput = document.getElementById("brandCustomInput");
    const brandCodeBadge = document.getElementById("brandCodeBadge");

    const barcodeForm = document.getElementById("barcodeForm");
    const saveBtn = document.getElementById("saveBtn");

    async function loadExistingOptions() {
        try {
            const [catRes, brnRes] = await Promise.all([
                fetch("/api/categories", { credentials: "same-origin" }),
                fetch("/api/brands", { credentials: "same-origin" })
            ]);

            if (catRes.ok && categorySelect) {
                const cats = await catRes.json();
                cats.forEach((c) => {
                    if (c.categoryName && c.categoryName.toUpperCase() !== "N/A") {
                        const opt = document.createElement("option");
                        opt.value = c.categoryName;
                        opt.textContent = `${c.categoryName} (${c.categoryCode})`;
                        opt.dataset.code = c.categoryCode;
                        categorySelect.insertBefore(opt, categorySelect.querySelector('option[value="__CUSTOM__"]'));
                    }
                });
            }

            if (brnRes.ok && brandSelect) {
                const brands = await brnRes.json();
                brands.forEach((b) => {
                    if (b.brandName && b.brandName.toUpperCase() !== "N/A") {
                        const opt = document.createElement("option");
                        opt.value = b.brandName;
                        opt.textContent = `${b.brandName} (${b.brandCode})`;
                        opt.dataset.code = b.brandCode;
                        brandSelect.insertBefore(opt, brandSelect.querySelector('option[value="__CUSTOM__"]'));
                    }
                });
            }
        } catch (err) {
            // Ignore initial list load errors
        }
    }

    function toggleCustom(selectEl, inputEl, badgeEl) {
        if (!selectEl || !inputEl || !badgeEl) return;
        if (selectEl.value === "__CUSTOM__") {
            inputEl.style.display = "block";
            inputEl.focus();
            badgeEl.textContent = "Code: Auto-generated (CAT-xxx / BRN-xxx)";
        } else if (selectEl.value === "N/A") {
            inputEl.style.display = "none";
            inputEl.value = "";
            badgeEl.textContent = "Code: N/A";
        } else {
            inputEl.style.display = "none";
            inputEl.value = "";
            const selectedOpt = selectEl.options[selectEl.selectedIndex];
            badgeEl.textContent = "Code: " + (selectedOpt.dataset.code || "Assigned");
        }
    }

    async function saveCategoryIfNeeded() {
        if (!categorySelect || !categoryCodeBadge) return;
        let nameToSave = "";
        if (categorySelect.value === "N/A") {
            categoryCodeBadge.textContent = "Code: N/A";
            return;
        } else if (categorySelect.value === "__CUSTOM__") {
            nameToSave = categoryCustomInput ? categoryCustomInput.value.trim() : "";
        } else {
            nameToSave = categorySelect.value.trim();
        }

        if (!nameToSave) return;

        const res = await fetch("/api/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ categoryName: nameToSave })
        });

        if (res.ok) {
            const saved = await res.json();
            categoryCodeBadge.textContent = `Saved: ${saved.categoryName} (${saved.categoryCode})`;
            if (categorySelect.value === "__CUSTOM__" && categoryCustomInput) {
                const exists = Array.from(categorySelect.options).some(o => o.value === saved.categoryName);
                if (!exists) {
                    const opt = document.createElement("option");
                    opt.value = saved.categoryName;
                    opt.textContent = `${saved.categoryName} (${saved.categoryCode})`;
                    opt.dataset.code = saved.categoryCode;
                    categorySelect.insertBefore(opt, categorySelect.querySelector('option[value="__CUSTOM__"]'));
                }
                categorySelect.value = saved.categoryName;
                categoryCustomInput.style.display = "none";
                categoryCustomInput.value = "";
            }
        }
    }

    async function saveBrandIfNeeded() {
        if (!brandSelect || !brandCodeBadge) return;
        let nameToSave = "";
        if (brandSelect.value === "N/A") {
            brandCodeBadge.textContent = "Code: N/A";
            return;
        } else if (brandSelect.value === "__CUSTOM__") {
            nameToSave = brandCustomInput ? brandCustomInput.value.trim() : "";
        } else {
            nameToSave = brandSelect.value.trim();
        }

        if (!nameToSave) return;

        const res = await fetch("/api/brands", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ brandName: nameToSave })
        });

        if (res.ok) {
            const saved = await res.json();
            brandCodeBadge.textContent = `Saved: ${saved.brandName} (${saved.brandCode})`;
            if (brandSelect.value === "__CUSTOM__" && brandCustomInput) {
                const exists = Array.from(brandSelect.options).some(o => o.value === saved.brandName);
                if (!exists) {
                    const opt = document.createElement("option");
                    opt.value = saved.brandName;
                    opt.textContent = `${saved.brandName} (${saved.brandCode})`;
                    opt.dataset.code = saved.brandCode;
                    brandSelect.insertBefore(opt, brandSelect.querySelector('option[value="__CUSTOM__"]'));
                }
                brandSelect.value = saved.brandName;
                brandCustomInput.style.display = "none";
                brandCustomInput.value = "";
            }
        }
    }

    if (categorySelect) {
        categorySelect.addEventListener("change", () => {
            toggleCustom(categorySelect, categoryCustomInput, categoryCodeBadge);
            if (categorySelect.value !== "__CUSTOM__" && categorySelect.value !== "N/A") {
                saveCategoryIfNeeded();
            }
        });
    }
    if (categoryCustomInput) {
        categoryCustomInput.addEventListener("blur", saveCategoryIfNeeded);
    }

    if (brandSelect) {
        brandSelect.addEventListener("change", () => {
            toggleCustom(brandSelect, brandCustomInput, brandCodeBadge);
            if (brandSelect.value !== "__CUSTOM__" && brandSelect.value !== "N/A") {
                saveBrandIfNeeded();
            }
        });
    }
    if (brandCustomInput) {
        brandCustomInput.addEventListener("blur", saveBrandIfNeeded);
    }

    if (barcodeForm) {
        barcodeForm.addEventListener("submit", async () => {
            await Promise.all([saveCategoryIfNeeded(), saveBrandIfNeeded()]);
        });
    }
    if (saveBtn) {
        saveBtn.addEventListener("click", async () => {
            await Promise.all([saveCategoryIfNeeded(), saveBrandIfNeeded()]);
        });
    }

    await loadExistingOptions();
});