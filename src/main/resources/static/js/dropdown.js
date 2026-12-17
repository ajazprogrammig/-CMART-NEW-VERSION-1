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
        const onChange = typeof config.onChange === "function" ? config.onChange : null;

        if (registry.has(instanceId)) {
            const existing = registry.get(instanceId);
            if (Array.isArray(config.items)) {
                existing.setItems(config.items, config.selectedValue ?? existing.getValue());
            }
            return existing;
        }

        let allItems = (Array.isArray(config.items) ? config.items : [])
            .map(normalizeItem)
            .filter(Boolean);

        let selectedValue = config.selectedValue != null ? String(config.selectedValue).trim() : "";
        let isOpen = false;
        let searchQuery = "";

        container.setAttribute("data-cmart-dd-instance", "true");
        container.innerHTML = `
            <div class="cmart-dd-box" style="position:relative;width:100%;">
                <input type="hidden" id="${escapeHtml(instanceId)}" name="${escapeHtml(inputName)}" value="${escapeHtml(selectedValue)}">
                <button type="button" class="cmart-dd-trigger" aria-expanded="false"
                    style="width:100%;display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;font-size:14px;cursor:pointer;text-align:left;">
                    <span class="cmart-dd-selected-text" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(placeholder)}</span>
                    <span class="cmart-dd-caret" style="margin-left:8px;font-size:11px;color:#475569;">▾</span>
                </button>
                <div class="cmart-dd-panel"
                    style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;z-index:2000;background:#fff;border:1px solid #cbd5e1;border-radius:6px;box-shadow:0 8px 20px rgba(15,23,42,0.14);padding:8px;">
                    <input type="text" class="cmart-dd-search" placeholder="${escapeHtml(searchPlaceholder)}" autocomplete="off"
                        style="width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid #cbd5e1;border-radius:5px;font-size:13px;margin-bottom:6px;outline:none;">
                    <div class="cmart-dd-options" style="max-height:190px;overflow-y:auto;"></div>
                </div>
            </div>
        `;

        const hiddenInput = container.querySelector(`#${CSS.escape(instanceId)}`);
        const triggerBtn = container.querySelector(".cmart-dd-trigger");
        const selectedTextEl = container.querySelector(".cmart-dd-selected-text");
        const panelEl = container.querySelector(".cmart-dd-panel");
        const searchInput = container.querySelector(".cmart-dd-search");
        const optionsEl = container.querySelector(".cmart-dd-options");

        function getSelectedItem() {
            return allItems.find((it) => it.value === selectedValue) || null;
        }

        function syncTriggerLabel() {
            const chosen = getSelectedItem();
            selectedTextEl.textContent = chosen ? chosen.label : placeholder;
            selectedTextEl.style.color = chosen ? "#0f172a" : "#64748b";
            hiddenInput.value = chosen ? chosen.value : "";
        }

        function renderOptions() {
            const q = searchQuery.trim().toLowerCase();
            const filtered = q
                ? allItems.filter((it) =>
                    it.label.toLowerCase().includes(q) || it.value.toLowerCase().includes(q)
                )
                : allItems;

            if (filtered.length === 0) {
                optionsEl.innerHTML = `<div class="cmart-dd-empty" style="padding:8px 10px;font-size:13px;color:#64748b;">No matching records</div>`;
                return;
            }

            optionsEl.innerHTML = filtered.map((it) => {
                const isSelected = it.value === selectedValue;
                return `
                    <div class="cmart-dd-option ${isSelected ? "selected" : ""}"
                         data-value="${escapeHtml(it.value)}"
                         style="padding:8px 10px;border-radius:4px;font-size:13.5px;cursor:pointer;background:${isSelected ? "#eff6ff" : "transparent"};color:${isSelected ? "#1d4ed8" : "#0f172a"};font-weight:${isSelected ? "600" : "400"};">
                        ${escapeHtml(it.label)}
                    </div>
                `;
            }).join("");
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

        function setValue(newVal, silent = false) {
            const normalizedVal = newVal != null ? String(newVal).trim() : "";
            const exists = allItems.some((it) => it.value === normalizedVal);
            selectedValue = exists ? normalizedVal : "";
            syncTriggerLabel();
            renderOptions();
            if (!silent && onChange) {
                onChange(getSelectedItem(), selectedValue);
            }
        }

        function setItems(newItems, keepOrSetValue = undefined) {
            allItems = (Array.isArray(newItems) ? newItems : [])
                .map(normalizeItem)
                .filter(Boolean);

            if (keepOrSetValue !== undefined) {
                const candidate = keepOrSetValue != null ? String(keepOrSetValue).trim() : "";
                selectedValue = allItems.some((it) => it.value === candidate) ? candidate : "";
            } else if (!allItems.some((it) => it.value === selectedValue)) {
                selectedValue = "";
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
            searchQuery = searchInput.value || "";
            renderOptions();
        });

        optionsEl.addEventListener("click", (e) => {
            const opt = e.target.closest(".cmart-dd-option");
            if (!opt) return;
            const chosenValue = opt.getAttribute("data-value") || "";
            setValue(chosenValue, false);
            setOpen(false);
        });

        syncTriggerLabel();
        renderOptions();

        const api = {
            id: instanceId,
            setItems,
            reload: (newItems, val) => setItems(newItems, val),
            setValue,
            getValue: () => selectedValue,
            getSelectedItem,
            setOpen,
            open: () => {
                closeAllDropdowns(instanceId);
                setOpen(true);
            },
            close: () => setOpen(false),
            destroy: () => {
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