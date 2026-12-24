(() => {
    const path = (window.location.pathname || "").toLowerCase();
    if (path.includes("/report") || path.endsWith("2.html")) return;

    const RULES = {
        brand: {
            apiMatch: "/api/brands",
            fields: [
                {
                    names: ["brandNameInput", "brandName", "brand_name", "name"],
                    label: "Brand Name",
                    required: true,
                    min: 2,
                    max: 120,
                    notOnlyDigits: true,
                    message: "Brand Name is required and cannot contain only numbers."
                },
                {
                    names: ["brandCodeInput", "brandCode", "brand_code", "code"],
                    label: "Brand Code",
                    required: false,
                    max: 40,
                    pattern: /^[A-Za-z0-9_-]*$/,
                    message: "Brand Code can only contain letters, numbers, '-' or '_'."
                }
            ]
        },
        category: {
            apiMatch: "/api/categories",
            fields: [
                {
                    names: ["categoryNameInput", "categoryName", "category_name", "name"],
                    label: "Category Name",
                    required: true,
                    min: 2,
                    max: 120,
                    notOnlyDigits: true,
                    message: "Category Name is required and cannot contain only numbers."
                },
                {
                    names: ["categoryCodeInput", "categoryCode", "category_code", "code"],
                    label: "Category Code",
                    required: false,
                    max: 40,
                    pattern: /^[A-Za-z0-9_-]*$/,
                    message: "Category Code can only contain letters, numbers, '-' or '_'."
                }
            ]
        },
        location: {
            apiMatch: "/api/locations",
            fields: [
                {
                    names: ["locCountryInput", "country"],
                    label: "Country",
                    required: true,
                    min: 2,
                    max: 100,
                    notOnlyDigits: true,
                    message: "Country is required and cannot contain only numbers."
                },
                {
                    names: ["locStateInput", "state"],
                    label: "State",
                    required: true,
                    min: 2,
                    max: 100,
                    notOnlyDigits: true,
                    message: "State is required and cannot contain only numbers."
                },
                {
                    names: ["locStateCodeInput", "stateCode", "state_code"],
                    label: "State Code",
                    required: false,
                    max: 50,
                    pattern: /^[A-Za-z0-9_-]*$/,
                    message: "State Code can only contain letters, numbers, '-' or '_'."
                },
                {
                    names: ["locDistrictInput", "district"],
                    label: "District",
                    required: false,
                    max: 100,
                    notOnlyDigits: true,
                    message: "District cannot contain only numbers."
                },
                {
                    names: ["locDistrictCodeInput", "districtCode", "district_code"],
                    label: "District Code",
                    required: false,
                    max: 50,
                    pattern: /^[A-Za-z0-9_-]*$/,
                    message: "District Code can only contain letters, numbers, '-' or '_'."
                },
                {
                    names: ["locCityInput", "city"],
                    label: "City",
                    required: true,
                    min: 2,
                    max: 100,
                    notOnlyDigits: true,
                    message: "City is required and cannot contain only numbers."
                },
                {
                    names: ["locPincodeInput", "pincode"],
                    label: "Pincode",
                    required: true,
                    pattern: /^\d{6}$/,
                    message: "Pincode must be a 6-digit number."
                },
                {
                    names: ["locAreaInput", "localArea", "local_area"],
                    label: "Local Area",
                    required: false,
                    max: 200
                }
            ]
        },
                supplier: {
                    apiMatch: "/api/suppliers",
                    fields: [
                        {
                            names: ["supNameInput", "mSupplierName", "supplierName", "supplier_name"],
                            label: "Supplier Name",
                            required: true,
                            min: 2,
                            max: 20,
                            notOnlyDigits: true,
                            pattern: /^[A-Za-z0-9 .,&()-]+$/,
                            message: "Supplier Name is required and cannot be only numbers."
                        },
                        {
                            names: ["supCodeInput", "mSupplierCode", "supplierCode", "supplier_code"],
                            label: "Supplier Code",
                            required: false,
                            max: 10,
                            pattern: /^[A-Za-z0-9_-]*$/,
                            message: "Supplier Code can only contain letters, numbers, '-' or '_'."
                        },
                        {
                            names: ["supContactInput", "mContactPerson", "contactPerson", "contact_person"],
                            label: "Contact Person",
                            required: false,
                            min: 2,
                            max: 30,
                            pattern: /^[A-Za-z .'-]+$/,
                            message: "Contact Person can only contain letters."
                        },
                        {
                            names: ["supMobileInput", "mMobile", "mobile", "phone"],
                            label: "Mobile",
                            required: false,
                            max: 10,
                            pattern: /^[6-9]\d{9}$/,
                            message: "Mobile must be a valid 10-digit Indian number."
                        },
                        {
                            names: ["supEmailInput", "mEmail", "email", "emailId", "email_id"],
                            label: "Email",
                            required: false,
                            type: "email",
                            max: 150,
                            message: "Please enter a valid email address."
                        },
                        {
                            names: ["supLocationSelect", "mLocation", "locationId", "location_id"],
                            label: "Location",
                            required: true,
                            nonEmptySelect: true,
                            message: "Please select a location."
                        }
                    ]
                },

        username: {
            apiMatch: "/api/users",
            fields: [
                {
                    names: ["userNameInput", "username", "user_name"],
                    label: "Username",
                    required: true,
                    min: 3,
                    max: 100,
                    pattern: /^[A-Za-z0-9_@.-]+$/,
                    message: "Username must be at least 3 characters (letters, numbers, '_', '.', '-', '@')."
                },
                {
                    names: ["userEmailInput", "emailId", "email_id", "email"],
                    label: "Email ID",
                    required: true,
                    type: "email",
                    max: 150,
                    message: "Please enter a valid email address."
                },
                {
                    names: ["userPasswordInput", "password", "passwordHash"],
                    label: "Password",
                    requiredOnCreate: true,
                    min: 1,
                    max: 255,
                    message: "Password is required."
                },
                {
                    names: ["userTypeSelect", "userType", "user_type"],
                    label: "User Type",
                    required: true,
                    nonEmptySelect: true,
                    positiveNumber: true,
                    message: "Please select a user type."
                },
                {
                    names: ["userLocationSelect", "locationId", "location_id"],
                    label: "Location",
                    required: true,
                    nonEmptySelect: true,
                    positiveNumber: true,
                    message: "Please select a location."
                }
            ]
        },
        qrcode: {
            apiMatch: "/api/inventory-products/batch",
            fields: [
                {
                    names: ["qrProductName", "productName", "product_name"],
                    label: "Product Name",
                    required: true,
                    min: 2,
                    max: 255,
                    notOnlyDigits: true,
                    message: "Product Name cannot contain only numbers."
                },
                {
                    names: ["qrInvoiceNo", "invoiceNo", "invoice_no"],
                    label: "Invoice No",
                    required: false,
                    pattern: /^\d{1,10}$/,
                    message: "Invoice No must be an integer of at most 10 digits."
                },
                { names: ["qrQtyInput", "numberOfProduct", "number_of_product", "stockQty"], label: "Quantity (NOP)", required: true, positiveNumber: true },
                { names: ["qrPurchaseAmount", "purchaseAmount", "purchase_price"], label: "Purchase Amount", required: true, positiveNumber: true },
                { names: ["qrProfitPercent", "profitPercentage", "profitPercent", "profit_percent"], label: "Profit (%)", required: false, minNum: 0, maxNum: 10000 },
                { names: ["qrMrpLabel", "mrp"], label: "MRP", required: false, positiveNumber: true },
                { names: ["qrDiscountMrp", "discountPercentage", "discount_percent"], label: "Discount(%) On MRP", required: false, minNum: 0, maxNum: 100 },
                { names: ["qrSaleAmountLabel", "saleAmount", "selling_price"], label: "Sale Amount", required: false, positiveNumber: true },
                { names: ["qrDiscountBatch", "discountPercentOnBatch", "discount_percent_on_batch"], label: "Discount(%) On Batch", required: false, minNum: 0, maxNum: 100 },
                { names: ["qrBatchAmountLabel", "batchAmount", "batch_amount"], label: "Batch Amount ( Per Item )", required: false, positiveNumber: true }
            ],
            extraCheck: (root) => {
                const errors = [];
                const purchase = readNumeric(root, ["qrPurchaseAmount", "purchaseAmount", "purchase_price"]);
                const profit = readNumeric(root, ["qrProfitPercent", "profitPercentage", "profitPercent", "profit_percent"]);
                let mrp = readNumeric(root, ["qrMrpLabel", "mrp"]);
                const discMrp = readNumeric(root, ["qrDiscountMrp", "discountPercentage", "discount_percent"]) ?? 0;
                let sale = readNumeric(root, ["qrSaleAmountLabel", "saleAmount", "selling_price"]);
                const discBatch = readNumeric(root, ["qrDiscountBatch", "discountPercentOnBatch", "discount_percent_on_batch"]) ?? 0;
                let batchAmt = readNumeric(root, ["qrBatchAmountLabel", "batchAmount", "batch_amount"]);

                if (mrp === null && purchase !== null && profit !== null) mrp = purchase * (1 + profit / 100);
                if (sale === null && mrp !== null) sale = mrp - (mrp * discMrp) / 100;
                if (batchAmt === null && mrp !== null) batchAmt = mrp - (mrp * discBatch) / 100;

                if (purchase !== null && mrp !== null && !(purchase < mrp)) errors.push("Purchase Amount must be less than MRP.");
                if (sale !== null && mrp !== null && !(sale < mrp)) errors.push("Sale Amount must be less than MRP.");
                if (purchase !== null && sale !== null && !(purchase < sale)) errors.push("Purchase Amount must be less than Sale Amount.");
                if (batchAmt !== null) {
                    if (purchase !== null && !(purchase < batchAmt)) errors.push("Batch Amount must be greater than Purchase Amount.");
                    if (mrp !== null && !(batchAmt < mrp)) errors.push("Batch Amount must be less than MRP.");
                }

                const now = new Date();
                const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

                const purDate = parseDateFlexible(readString(root, ["qrPurchaseDate", "purchaseDateTime", "purchaseDate", "purchase_date"]));
                const mfgDate = parseDateFlexible(readString(root, ["qrMfgDate", "manufacturingDateTime", "manufacturingDate", "manufacturing_date"]));
                const expDate = parseDateFlexible(readString(root, ["qrExpDate", "expiryDateTime", "expiryDate", "expiry_date"]));

                if (purDate && purDate > endOfToday) {
                    errors.push("Purchase Date must be today or an earlier date.");
                }
                if (purDate && mfgDate && mfgDate > purDate) {
                    errors.push("Manufacturing Date cannot be later than Purchase Date.");
                }
                if (mfgDate && expDate && expDate < mfgDate) {
                    errors.push("Expiry Date must be later than Manufacturing Date.");
                }
                return errors;
            }
        }
    };

    function detectModule() {
        if (path.includes("brand")) return "brand";
        if (path.includes("category")) return "category";
        if (path.includes("location")) return "location";
        if (path.includes("supplier")) return "supplier";
        if (path.includes("username") || path.includes("user")) return "username";
        if (path.includes("qrcode") || path.includes("barcode")) return "qrcode";
        if (document.getElementById("supAddForm") || document.getElementById("supNameInput")) return "supplier";
        if (document.getElementById("qrAddForm") || document.getElementById("qrProductName")) return "qrcode";
        return null;
    }

    function findField(root, names) {
        for (const name of names) {
            const el = root.querySelector(`[name="${name}"], #${name}`) || document.getElementById(name);
            if (el) return el;
        }
        return null;
    }

    function readString(root, names) {
        const el = findField(root, names);
        if (!el) return "";
        if (el.value !== undefined && el.value !== null && String(el.value).trim() !== "") return String(el.value).trim();
        return (el.textContent || "").trim();
    }

    function readNumeric(root, names) {
        const raw = readString(root, names);
        if (raw === "") return null;
        const n = Number(raw.replace(/[₹,\s]/g, ""));
        return Number.isFinite(n) ? n : NaN;
    }

    function parseDateFlexible(raw) {
        if (!raw) return null;
        const dm = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?$/);
        if (dm) {
            const dt = new Date(Number(dm[3]), Number(dm[2]) - 1, Number(dm[1]), Number(dm[4] || 0), Number(dm[5] || 0), 0);
            return Number.isNaN(dt.getTime()) ? null : dt;
        }
        const dt = new Date(raw);
        return Number.isNaN(dt.getTime()) ? null : dt;
    }

    function showBanner(errors) {
        let box = document.getElementById("addValidationBanner");
        if (!box) {
            box = document.createElement("div");
            box.id = "addValidationBanner";
            box.style.cssText = "background:#fef2f2;color:#991b1b;border:1px solid #fca5a5;padding:10px 14px;border-radius:8px;margin:10px 0;font-size:13px;white-space:pre-line;";
            const anchor = document.getElementById("supAddForm") || document.getElementById("qrAddForm") || document.querySelector("form") || document.querySelector("main") || document.body;
            anchor.prepend(box);
        }
        if (!errors.length) {
            box.style.display = "none";
            box.textContent = "";
            return;
        }
        box.style.display = "block";
        box.textContent = errors.map((e) => "• " + e).join("\n");
    }

    function hideSuccessMsg() {
        for (const id of ["qrMsg", "supMsg"]) {
            const el = document.getElementById(id);
            if (el && /saved|ok/i.test(el.textContent || "")) {
                el.style.display = "none";
            }
        }
    }

    function setFieldError(el, msg) {
        if (!el || el.value === undefined) return;
        el.style.borderColor = msg ? "#dc2626" : "";
        let errEl = el.parentElement?.querySelector(".add-val-err");
        if (!msg) {
            if (errEl) errEl.remove();
            return;
        }
        if (!errEl) {
            errEl = document.createElement("small");
            errEl.className = "add-val-err";
            errEl.style.cssText = "color:#dc2626;display:block;font-size:12px;margin-top:3px;";
            el.insertAdjacentElement("afterend", errEl);
        }
        errEl.textContent = msg;
    }

    function validateForm(root, ruleSet) {
        const errors = [];
        let firstInvalid = null;

        for (const rule of ruleSet.fields) {
            const el = findField(root, rule.names);
            if (!el) continue;
            const val = readString(root, rule.names);
            let fieldErr = "";

            const isEditMode = Boolean(root.dataset?.editId || root.querySelector('[name="id"], #editId')?.value);
            const isReq = rule.required || (rule.requiredOnCreate && !isEditMode);

            if (isReq && (val === "" || (rule.nonEmptySelect && (val === "0" || val === "-1")))) {
                fieldErr = rule.message || `${rule.label} is required.`;
            } else if (val !== "") {
                if (rule.notOnlyDigits && /^\d+$/.test(val)) fieldErr = rule.message || `${rule.label} cannot contain only numbers.`;
                else if (rule.min && val.length < rule.min) fieldErr = `${rule.label} must be at least ${rule.min} characters.`;
                else if (rule.max && val.length > rule.max) fieldErr = `${rule.label} must be at most ${rule.max} characters.`;
                else if (rule.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) fieldErr = rule.message || "Please enter a valid email address.";
                else if (rule.pattern && !rule.pattern.test(val)) fieldErr = rule.message || `${rule.label} format is invalid.`;
                else if (rule.positiveNumber) {
                    const n = Number(val.replace(/[₹,\s]/g, ""));
                    if (!Number.isFinite(n) || n <= 0) fieldErr = rule.message || `${rule.label} must be greater than 0.`;
                } else if (rule.minNum !== undefined || rule.maxNum !== undefined) {
                    const n = Number(val.replace(/[₹,\s]/g, ""));
                    if (!Number.isFinite(n) || (rule.minNum !== undefined && n < rule.minNum) || (rule.maxNum !== undefined && n > rule.maxNum)) {
                        fieldErr = `${rule.label} must be between ${rule.minNum ?? 0} and ${rule.maxNum ?? 100}.`;
                    }
                }
            }

            setFieldError(el, fieldErr);
            if (fieldErr) {
                errors.push(fieldErr);
                if (!firstInvalid && el.focus) firstInvalid = el;
            }
        }

        if (typeof ruleSet.extraCheck === "function") {
            errors.push(...(ruleSet.extraCheck(root) || []));
        }

        showBanner(errors);
        if (firstInvalid) firstInvalid.focus();
        return errors;
    }

    function validateCurrentPage() {
        const moduleKey = detectModule();
        if (!moduleKey || !RULES[moduleKey]) return true;
        const root = document.getElementById("supAddForm") || document.getElementById("qrAddForm") || document.querySelector("form") || document.body;
        const errors = validateForm(root, RULES[moduleKey]);
        if (errors.length) {
            hideSuccessMsg();
            alert(errors.join("\n"));
            return false;
        }
        return true;
    }

    function installNetworkGuards(apiMatch) {
        if (!apiMatch) return;

        if (typeof window.fetch === "function") {
            const origFetch = window.fetch.bind(window);
            window.fetch = async (input, init = {}) => {
                const url = typeof input === "string" ? input : (input?.url || "");
                const method = (init?.method || (typeof input !== "string" ? input?.method : "GET") || "GET").toUpperCase();
                if (url.includes(apiMatch) && (method === "POST" || method === "PUT")) {
                    if (!validateCurrentPage()) {
                        return new Response(JSON.stringify({ success: false, message: "Validation failed." }), {
                            status: 400,
                            headers: { "Content-Type": "application/json" }
                        });
                    }
                }
                return origFetch(input, init);
            };
        }

        const origOpen = XMLHttpRequest.prototype.open;
        const origSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
            this._valMethod = String(method || "").toUpperCase();
            this._valUrl = String(url || "");
            return origOpen.call(this, method, url, ...rest);
        };
        XMLHttpRequest.prototype.send = function (body) {
            if (this._valUrl && this._valUrl.includes(apiMatch) && (this._valMethod === "POST" || this._valMethod === "PUT")) {
                if (!validateCurrentPage()) return;
            }
            return origSend.call(this, body);
        };
    }

    function attachValidation() {
        const moduleKey = detectModule();
        if (!moduleKey || !RULES[moduleKey]) return;
        const ruleSet = RULES[moduleKey];

        installNetworkGuards(ruleSet.apiMatch);

        document.addEventListener("submit", (e) => {
            const form = e.target;
            if (!form || form.tagName !== "FORM") return;
            if (validateForm(form, ruleSet).length) {
                hideSuccessMsg();
                e.preventDefault();
                e.stopImmediatePropagation();
            }
        }, true);

        document.addEventListener("click", (e) => {
            const btn = e.target.closest("button, input[type='submit']");
            if (!btn) return;
            const txt = (btn.textContent || btn.value || "").toLowerCase();
            const isSaveBtn = btn.matches('[type="submit"], [data-validate-submit="true"], #saveBtn, #submitBtn, #supSubmitBtn, #qrGenerateSaveBtn')
                || txt.includes("save") || txt.includes("generate") || txt.includes("submit");
            if (!isSaveBtn) return;

            const container = btn.closest("form") || document.body;
            if (validateForm(container, ruleSet).length) {
                hideSuccessMsg();
                e.preventDefault();
                e.stopImmediatePropagation();
            }
        }, true);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", attachValidation);
    } else {
        attachValidation();
    }

    window.AddValidation = {
        validateForm,
        validateCurrentPage,
        guardSave: () => validateCurrentPage(),
        RULES
    };
})();
```[cite: 16]

Replace karne ke baad server restart/rebuild aur `Ctrl + Shift + R` se hard reload kar lein.
