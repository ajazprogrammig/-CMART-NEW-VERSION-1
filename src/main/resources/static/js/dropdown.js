// src/main/resources/static/js/dropdown.js
(() => {
    const registry = new Map();

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function normalizeItem(raw) {
        if (raw == null) return null;
        if (typeof raw === "string" || typeof raw === "number") {
            const s = String(raw).trim();
            if (!s) return null;
            return { value: s, label: s, raw };
        }
        const value = raw.value ?? raw.id ?? raw.locationId ?? raw.location_id ?? raw.supplierId ?? raw.supplier_id ?? raw.code ?? raw.label ?? raw.name;
        const label = raw.label ?? raw.text ?? raw.name ?? raw.supplierName ?? raw.nam ?? raw.username ?? raw.categoryName ?? raw.brandName ?? value;
        if (value == null || String(value).trim() === "") return null;
        return {
            value: String(value).trim(),
            label: String(label ?? value).trim(),
            raw
        };
    }

    function toValueList(input) {
        if (Array.isArray(input)) {
            return Array.from(new Set(
                input.map((v) => (v == null ? "" : String(v).trim())).filter(Boolean)
            ));
        }
        if (input == null) return [];
        const raw = String(input).trim();
        if (!raw) return [];
        return Array.from(new Set(raw.split(",").map((v) => v.trim()).filter(Boolean)));
    }

    function closeAllDropdowns(exceptId = null) {
        registry.forEach((inst, id) => {
            if (id !== exceptId) {
                if (typeof inst.setOpen === "function") {
                    inst.setOpen(false);
                } else if (typeof inst.close === "function") {
                    inst.close();
                }
            }
        });
    }

    document.addEventListener("click", (e) => {
        if (!e.target.closest("[data-cmart-dd-instance='true']")) {
            closeAllDropdowns(null);
        }
    });

    function createDropdown(config) {
        const containerId = config?.containerId;
        const container = typeof containerId === "string"
            ? document.getElementById(containerId)
            : containerId;

        if (!container) {
            console.warn("CmartDropdown: container not found for", containerId);
            return null;
        }

        const instanceId = config.id || (typeof containerId === "string" ? containerId : `dd_${registry.size + 1}`);
        const placeholder = config.placeholder || "-- Select --";
        const searchPlaceholder = config.searchPlaceholder || "Search...";
        const inputName = config.name || instanceId;
        const multiple = config.multiple !== false; // Multiselect enabled by default across all dropdowns
        const maxRendered = Number.isFinite(config.maxRendered) && config.maxRendered > 0 ? config.maxRendered : 500;
        const onChange = typeof config.onChange === "function" ? config.onChange : null;

        if (registry.has(instanceId)) {
            const existing = registry.get(instanceId);
            if (Array.isArray(config.items)) {
                const nextSel = config.selectedValues ?? config.selectedValue ?? existing.getValues();
                existing.setItems(config.items, nextSel);
            }
            return existing;
        }

        let allItems = (Array.isArray(config.items) ? config.items : [])
            .map(normalizeItem)
            .filter(Boolean);

        let selectedValues = toValueList(config.selectedValues ?? config.selectedValue);
        if (!multiple && selectedValues.length > 1) {
            selectedValues = [selectedValues[0]];
        }

        let isOpen = false;
        let searchQuery = "";
        let searchTimer = null;

        container.setAttribute("data-cmart-dd-instance", "true");
        container.innerHTML = `
            <div class="cmart-dd-box" style="position:relative;width:100%;">
                <input type="hidden" id="${escapeHtml(instanceId)}" name="${escapeHtml(inputName)}" value="${escapeHtml(selectedValues.join(","))}">
                <button type="button" class="cmart-dd-trigger" aria-expanded="false"
                    style="width:100%;display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;font-size:14px;cursor:pointer;text-align:left;">
                    <span class="cmart-dd-selected-text" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(placeholder)}</span>
                    <span class="cmart-dd-caret" style="margin-left:8px;font-size:11px;color:#475569;">▾</span>
                </button>
                <div class="cmart-dd-panel"
                    style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;z-index:2000;background:#fff;border:1px solid #cbd5e1;border-radius:6px;box-shadow:0 8px 20px rgba(15,23,42,0.14);padding:8px;">
                    <input type="text" class="cmart-dd-search" placeholder="${escapeHtml(searchPlaceholder)}" autocomplete="off"
                        style="width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid #cbd5e1;border-radius:5px;font-size:13px;margin-bottom:6px;outline:none;">
                    ${multiple ? `
                        <div class="cmart-dd-toolbar" style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;font-size:12px;">
                            <div style="display:flex;gap:6px;">
                                <button type="button" class="cmart-dd-select-all" style="padding:3px 8px;border:1px solid #cbd5e1;border-radius:4px;background:#f8fafc;color:#0f172a;cursor:pointer;font-size:12px;">All</button>
                                <button type="button" class="cmart-dd-clear-all" style="padding:3px 8px;border:1px solid #cbd5e1;border-radius:4px;background:#f8fafc;color:#0f172a;cursor:pointer;font-size:12px;">Clear</button>
                            </div>
                            <span class="cmart-dd-count" style="color:#64748b;">0 selected</span>
                        </div>
                    ` : ""}
                    <div class="cmart-dd-options" style="max-height:220px;overflow-y:auto;"></div>
                </div>
            </div>
        `;

        const hiddenInput = container.querySelector(`#${CSS.escape(instanceId)}`);
        const triggerBtn = container.querySelector(".cmart-dd-trigger");
        const selectedTextEl = container.querySelector(".cmart-dd-selected-text");
        const panelEl = container.querySelector(".cmart-dd-panel");
        const searchInput = container.querySelector(".cmart-dd-search");
        const selectAllBtn = container.querySelector(".cmart-dd-select-all");
        const clearAllBtn = container.querySelector(".cmart-dd-clear-all");
        const countEl = container.querySelector(".cmart-dd-count");
        const optionsEl = container.querySelector(".cmart-dd-options");

        function getSelectedItems() {
            const set = new Set(selectedValues);
            return allItems.filter((it) => set.has(it.value));
        }

        function getSelectedItem() {
            const items = getSelectedItems();
            return items.length ? items[0] : null;
        }

        function syncTriggerLabel() {
            const chosen = getSelectedItems();
            hiddenInput.value = multiple
                ? chosen.map((it) => it.value).join(",")
                : (chosen[0]?.value || "");

            if (countEl) {
                countEl.textContent = `${chosen.length} selected`;
            }

            if (!chosen.length) {
                selectedTextEl.textContent = placeholder;
                selectedTextEl.style.color = "#64748b";
                return;
            }

            selectedTextEl.style.color = "#0f172a";
            if (!multiple) {
                selectedTextEl.textContent = chosen[0].label;
            } else if (chosen.length <= 2) {
                selectedTextEl.textContent = chosen.map((it) => it.label).join(", ");
            } else {
                selectedTextEl.textContent = `${chosen.length} selected (${chosen[0].label} +${chosen.length - 1})`;
            }
        }

        function getFilteredItems() {
            const q = searchQuery.trim().toLowerCase();
            if (!q) return allItems;
            return allItems.filter((it) =>
                it.label.toLowerCase().includes(q) || it.value.toLowerCase().includes(q)
            );
        }

        function renderOptions() {
            const selectedSet = new Set(selectedValues);
            const filtered = getFilteredItems();

            if (filtered.length === 0) {
                optionsEl.innerHTML = `<div class="cmart-dd-empty" style="padding:8px 10px;font-size:13px;color:#64748b;">No matching records</div>`;
                return;
            }

            const sliced = filtered.slice(0, maxRendered);
            const remaining = filtered.length - sliced.length;

            const rowsHtml = sliced.map((it) => {
                const isSelected = selectedSet.has(it.value);
                if (multiple) {
                    return `
                        <label class="cmart-dd-option ${isSelected ? "selected" : ""}"
                               data-value="${escapeHtml(it.value)}"
                               style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:4px;font-size:13.5px;cursor:pointer;background:${isSelected ? "#eff6ff" : "transparent"};color:${isSelected ? "#1d4ed8" : "#0f172a"};font-weight:${isSelected ? "600" : "400"};">
                            <input type="checkbox" class="cmart-dd-checkbox" ${isSelected ? "checked" : ""} style="cursor:pointer;flex-shrink:0;">
                            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.label)}</span>
                        </label>
                    `;
                }
                return `
                    <div class="cmart-dd-option ${isSelected ? "selected" : ""}"
                         data-value="${escapeHtml(it.value)}"
                         style="padding:8px 10px;border-radius:4px;font-size:13.5px;cursor:pointer;background:${isSelected ? "#eff6ff" : "transparent"};color:${isSelected ? "#1d4ed8" : "#0f172a"};font-weight:${isSelected ? "600" : "400"};">
                        ${escapeHtml(it.label)}
                    </div>
                `;
            }).join("");

            const footerHtml = remaining > 0
                ? `<div class="cmart-dd-more" style="padding:6px 10px;font-size:12px;color:#64748b;border-top:1px solid #f1f5f9;">Type to narrow down — ${remaining} more matching items</div>`
                : "";

            optionsEl.innerHTML = rowsHtml + footerHtml;
        }

        function emitChange() {
            if (!onChange) return;
            const items = getSelectedItems();
            onChange(multiple ? items : (items[0] || null), multiple ? selectedValues.slice() : (selectedValues[0] || ""));
        }

        function setOpen(openState) {
            isOpen = Boolean(openState);
            panelEl.style.display = isOpen ? "block" : "none";
            triggerBtn.setAttribute("aria-expanded", String(isOpen));
            if (isOpen) {
                searchQuery = "";
                searchInput.value = "";
                renderOptions();
                setTimeout(() => searchInput.focus(), 0);
            }
        }

        function setValues(newVals, silent = false) {
            const validSet = new Set(allItems.map((it) => it.value));
            let next = toValueList(newVals).filter((v) => validSet.has(v));
            if (!multiple && next.length > 1) {
                next = [next[0]];
            }
            selectedValues = next;
            syncTriggerLabel();
            renderOptions();
            if (!silent) emitChange();
        }

        function setValue(newVal, silent = false) {
            setValues(newVal ? [newVal] : [], silent);
        }

        function setItems(newItems, keepOrSetValues = undefined) {
            allItems = (Array.isArray(newItems) ? newItems : [])
                .map(normalizeItem)
                .filter(Boolean);

            const validSet = new Set(allItems.map((it) => it.value));
            if (keepOrSetValues !== undefined) {
                let next = toValueList(keepOrSetValues).filter((v) => validSet.has(v));
                if (!multiple && next.length > 1) next = [next[0]];
                selectedValues = next;
            } else {
                selectedValues = selectedValues.filter((v) => validSet.has(v));
            }

            syncTriggerLabel();
            renderOptions();
        }

        triggerBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const nextState = !isOpen;
            closeAllDropdowns(instanceId);
            setOpen(nextState);
        });

        panelEl.addEventListener("click", (e) => {
            e.stopPropagation();
        });

        searchInput.addEventListener("input", () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                searchQuery = searchInput.value || "";
                renderOptions();
            }, 80);
        });

        selectAllBtn?.addEventListener("click", (e) => {
            e.preventDefault();
            const filteredVals = getFilteredItems().map((it) => it.value);
            selectedValues = Array.from(new Set([...selectedValues, ...filteredVals]));
            syncTriggerLabel();
            renderOptions();
            emitChange();
        });

        clearAllBtn?.addEventListener("click", (e) => {
            e.preventDefault();
            if (!searchQuery.trim()) {
                selectedValues = [];
            } else {
                const removeSet = new Set(getFilteredItems().map((it) => it.value));
                selectedValues = selectedValues.filter((v) => !removeSet.has(v));
            }
            syncTriggerLabel();
            renderOptions();
            emitChange();
        });

        optionsEl.addEventListener("click", (e) => {
            const opt = e.target.closest(".cmart-dd-option");
            if (!opt) return;
            const chosenValue = opt.getAttribute("data-value") || "";
            if (!chosenValue) return;

            if (multiple) {
                e.preventDefault();
                if (selectedValues.includes(chosenValue)) {
                    selectedValues = selectedValues.filter((v) => v !== chosenValue);
                } else {
                    selectedValues = [...selectedValues, chosenValue];
                }
                syncTriggerLabel();
                renderOptions();
                emitChange();
            } else {
                setValue(chosenValue, false);
                setOpen(false);
            }
        });

        syncTriggerLabel();
        renderOptions();

        const api = {
            id: instanceId,
            multiple,
            setItems,
            reload: (newItems, vals) => setItems(newItems, vals),
            setValue,
            setValues,
            getValue: () => (multiple ? selectedValues.join(",") : (selectedValues[0] || "")),
            getValues: () => selectedValues.slice(),
            getSelectedItem,
            getSelectedItems,
            setOpen,
            open: () => {
                closeAllDropdowns(instanceId);
                setOpen(true);
            },
            close: () => setOpen(false),
            destroy: () => {
                clearTimeout(searchTimer);
                registry.delete(instanceId);
                container.innerHTML = "";
            }
        };

        registry.set(instanceId, api);
        return api;
    }

    function getInstance(id) {
        return registry.get(id) || null;
    }

    window.CmartDropdown = {
        create: createDropdown,
        get: getInstance,
        closeAll: () => closeAllDropdowns(null)
    };
})();