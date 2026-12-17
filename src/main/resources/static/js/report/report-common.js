window.CmartReportUI = (() => {
    const esc = (v) => String(v ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const fmt = (v) => {
        if (v == null) return "";
        if (typeof v === "string") {
            try { return JSON.stringify(JSON.parse(v), null, 2); } catch (_) { return v; }
        }
        return JSON.stringify(v, null, 2);
    };

    function toIsoDate(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    }

    function computeDateRange(mode) {
        const now = new Date();
        if (mode === "Daily") {
            const s = toIsoDate(now);
            return { startDate: s, endDate: s };
        }
        if (mode === "Weekly") {
            const day = now.getDay(); // 0=Sun..6=Sat
            const diffToMon = (day + 6) % 7;
            const start = new Date(now);
            start.setDate(now.getDate() - diffToMon);
            const end = new Date(start);
            end.setDate(start.getDate() + 6);
            return { startDate: toIsoDate(start), endDate: toIsoDate(end) };
        }
        if (mode === "Monthly") {
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            return { startDate: toIsoDate(start), endDate: toIsoDate(end) };
        }
        return null;
    }

    function createMultiSelect(container, labelText, options = [], { defaultSelected = [] } = {}) {
        container.innerHTML = `
            <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">${esc(labelText)}</label>
            <div style="position:relative;">
                <button type="button" class="ms-btn" style="width:100%;text-align:left;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;">
                    <span class="ms-label">Select ${esc(labelText)}</span>
                </button>
                <div class="ms-menu" style="display:none;position:absolute;top:100%;left:0;right:0;background:#fff;border:1px solid #cbd5e1;border-radius:7px;box-shadow:0 8px 20px rgba(0,0,0,0.12);z-index:50;padding:8px;max-height:220px;overflow:auto;">
                    <input type="text" class="ms-search" placeholder="Search..." style="width:100%;padding:6px 8px;border:1px solid #e2e8f0;border-radius:5px;margin-bottom:6px;">
                    <div class="ms-list"></div>
                </div>
            </div>
        `;
        const btn = container.querySelector(".ms-btn");
        const lbl = container.querySelector(".ms-label");
        const menu = container.querySelector(".ms-menu");
        const search = container.querySelector(".ms-search");
        const list = container.querySelector(".ms-list");
        const selected = new Set(defaultSelected);
        let items = options.slice();

        const syncLabel = () => {
            lbl.textContent = selected.size
                ? Array.from(selected).join(", ")
                : `Select ${labelText}`;
        };

        const renderList = () => {
            const q = search.value.trim().toLowerCase();
            const filtered = q ? items.filter((x) => String(x).toLowerCase().includes(q)) : items;
            list.innerHTML = filtered.map((opt) => {
                const val = String(opt);
                const checked = selected.has(val) ? "checked" : "";
                return `<label style="display:flex;align-items:center;gap:6px;padding:4px 2px;cursor:pointer;font-size:13px;">
                    <input type="checkbox" value="${esc(val)}" ${checked}>
                    <span>${esc(val)}</span>
                </label>`;
            }).join("") || `<div style="color:#64748b;font-size:12px;">No options</div>`;
        };

        list.addEventListener("change", (e) => {
            const cb = e.target.closest("input[type='checkbox']");
            if (!cb) return;
            if (cb.checked) selected.add(cb.value);
            else selected.delete(cb.value);
            syncLabel();
        });

        search.addEventListener("input", renderList);
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const open = menu.style.display === "block";
            document.querySelectorAll(".ms-menu").forEach((m) => (m.style.display = "none"));
            menu.style.display = open ? "none" : "block";
            if (!open) renderList();
        });
        document.addEventListener("click", (e) => {
            if (!container.contains(e.target)) menu.style.display = "none";
        });

        syncLabel();
        renderList();

        return {
            setOptions(newOpts, resetSelection = true) {
                items = Array.from(new Set((newOpts || []).map((x) => String(x).trim()).filter(Boolean)));
                if (resetSelection) selected.clear();
                syncLabel();
                renderList();
            },
            getSelected() {
                return Array.from(selected);
            }
        };
    }

    function createIoBox(parent) {
        parent.innerHTML = `
            <div style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div style="background:#0f172a;color:#f8fafc;border-radius:8px;padding:12px;">
                    <div style="font-weight:700;color:#fbbf24;font-size:12px;margin-bottom:6px;">REQUEST</div>
                    <pre data-req style="margin:0;white-space:pre-wrap;font-size:12px;color:#fde68a;">No request yet</pre>
                </div>
                <div style="background:#0f172a;color:#f8fafc;border-radius:8px;padding:12px;">
                    <div style="font-weight:700;color:#34d399;font-size:12px;margin-bottom:6px;">RESPONSE</div>
                    <pre data-res style="margin:0;white-space:pre-wrap;font-size:12px;color:#a7f3d0;">No response yet</pre>
                </div>
            </div>
        `;
        const reqEl = parent.querySelector("[data-req]");
        const resEl = parent.querySelector("[data-res]");
        return {
            async send(url, method = "GET", body = null) {
                const reqObj = { method, url, ...(body != null ? { body } : {}) };
                reqEl.textContent = fmt(reqObj);
                const r = await fetch(url, {
                    method,
                    credentials: "same-origin",
                    headers: {
                        "Accept": "application/json",
                        ...(body != null ? { "Content-Type": "application/json" } : {})
                    },
                    ...(body != null ? { body: JSON.stringify(body) } : {})
                });
                const txt = await r.text();
                let data = txt;
                try { data = JSON.parse(txt); } catch (_) {}
                const resObj = { status: r.status, ok: r.ok, data };
                resEl.textContent = fmt(resObj);
                return resObj;
            }
        };
    }

    function buildTable(rows, columns = null) {
        if (!Array.isArray(rows) || !rows.length) {
            return `<p style="color:#64748b;margin:8px 0;">No records found.</p>`;
        }
        const cols = columns || Array.from(rows.reduce((s, r) => {
            if (r && typeof r === "object") Object.keys(r).forEach((k) => s.add(k));
            return s;
        }, new Set()));

        const ths = cols.map((c) => `<th>${esc(c)}</th>`).join("");
        const trs = rows.map((row, i) => {
            const tds = cols.map((c) => {
                const v = row?.[c];
                return `<td>${esc(v != null && typeof v === "object" ? JSON.stringify(v) : v)}</td>`;
            }).join("");
            return `<tr><td>${i + 1}</td>${tds}</tr>`;
        }).join("");

        return `<div style="overflow:auto;"><table class="cmart-report-table"><thead><tr><th>SR.NO.</th>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
    }

    return { computeDateRange, createMultiSelect, createIoBox, buildTable };
})();