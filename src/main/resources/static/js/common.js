(() => {
    function escapeHtml(v) {
        return String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function removeOverlay(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    function setFieldValue(id, value) {
        const el = document.getElementById(id);
        if (el) el.value = value ?? "";
    }

    function setFieldText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    }

    function toDatetimeLocal(val) {
        if (!val) return "";
        const s = String(val).trim().replace(" ", "T");
        return s.length >= 16 ? s.slice(0, 16) : s;
    }

    function toNum(v) {
        const n = Number(String(v ?? 0).replace(/[₹,\s%]/g, ""));
        return Number.isFinite(n) ? n : 0;
    }

    function formatLocalDate(d) {
        const date = d instanceof Date ? d : new Date();
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    }

    function toList(val) {
        if (Array.isArray(val)) return val;
        if (val instanceof Set) return Array.from(val);
        if (val && typeof val === "object") return Object.keys(val);
        return [];
    }

    function unwrapRows(payload) {
        if (Array.isArray(payload)) return payload;
        if (Array.isArray(payload?.rows)) return payload.rows;
        if (Array.isArray(payload?.data)) return payload.data;
        return [];
    }

    function averageNumericColumn(rows, key, decimals = 2, suffix = "%") {
        const list = Array.isArray(rows) ? rows : [];
        if (!list.length) return "";
        const sum = list.reduce((acc, r) => acc + toNum(r?.[key]), 0);
        return `${(sum / list.length).toFixed(decimals)}${suffix}`;
    }

    function resolveDateRange(mode, fromVal = "", toVal = "") {
        const now = new Date();
        const todayStr = formatLocalDate(now);
        if (mode === "daily") return { startDate: todayStr, endDate: todayStr };
        if (mode === "weekly") {
            const start = new Date(now);
            start.setDate(now.getDate() - 6);
            return { startDate: formatLocalDate(start), endDate: todayStr };
        }
        if (mode === "monthly") {
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            return { startDate: formatLocalDate(start), endDate: todayStr };
        }
        if (mode === "custom") {
            const from = fromVal || "";
            const to = toVal || from;
            return { startDate: from, endDate: to };
        }
        return { startDate: "", endDate: "" };
    }

    function resolveQrSrc(item) {
        const raw = item?.qrImageBase64 ?? item?.qr_image_base64 ?? item?.qrImage ?? "";
        if (!raw) return "";
        if (typeof raw === "string") {
            return raw.startsWith("data:") ? raw : `data:image/png;base64,${raw}`;
        }
        return "";
    }

    function resolveBillImageSrc(row) {
        const raw = row?.billImageBase64
            ?? row?.bill_image_base64
            ?? row?.billImage
            ?? row?.bill_image
            ?? row?.imageBase64
            ?? row?.billImageUrl
            ?? row?.bill_image_url
            ?? row?.billUrl
            ?? "";
        if (!raw || typeof raw !== "string") return "";
        const s = raw.trim();
        if (!s) return "";
        if (s.startsWith("data:") || s.startsWith("http://") || s.startsWith("https://") || s.startsWith("/")) {
            return s;
        }
        return `data:image/png;base64,${s}`;
    }

    async function fetchJsonSafe(url, options = {}) {
        const res = await fetch(url, { credentials: "same-origin", ...options });
        const rawText = await res.text();
        let data = {};
        try {
            data = rawText ? JSON.parse(rawText) : {};
        } catch (_) {
            data = { message: rawText };
        }
        return { res, data, rawText };
    }

    function extractServerErrorMessage(data, fallbackMessage = "Request failed.") {
        if (typeof data === "string" && data.trim()) return data.trim();
        if (Array.isArray(data?.errors) && data.errors.length) {
            return data.errors.join("\n");
        }
        const candidates = [
            data?.message,
            data?.error,
            data?.detail,
            data?.alert,
            data?.data?.message
        ];
        for (const c of candidates) {
            if (typeof c === "string" && c.trim()) return c.trim();
        }
        return fallbackMessage;
    }

    function extractRawList(data) {
        if (Array.isArray(data)) return data;
        return (
            (Array.isArray(data?.products) && data.products) ||
            (Array.isArray(data?.items) && data.items) ||
            (Array.isArray(data?.qrCodes) && data.qrCodes) ||
            (Array.isArray(data?.data) && data.data) ||
            []
        );
    }

    function extractQrItems(data, fallbackName = "", fallbackMrp = "0.00", fallbackSale = "0.00") {
        const rawList = extractRawList(data);
        return rawList.map((item, i) => ({
            index: i + 1,
            batchId: item.batchId ?? item.batch_id ?? (Array.isArray(data) ? "" : (data?.batchId ?? data?.batch_id ?? "")),
            qrCode: item.qrCode ?? item.qr_code ?? item.code ?? `QR-${i + 1}`,
            productName: item.productName ?? item.product_name ?? fallbackName,
            mrp: item.mrp ?? fallbackMrp,
            saleAmount: item.saleAmount ?? item.sale_amount ?? fallbackSale,
            imgSrc: resolveQrSrc(item)
        }));
    }

    function normalizeItemsFromLastPayload(lastJson, fallback = {}) {
        const candidates = [];
        if (Array.isArray(lastJson)) candidates.push(...lastJson);
        if (Array.isArray(lastJson?.products)) candidates.push(...lastJson.products);
        if (Array.isArray(lastJson?.items)) candidates.push(...lastJson.items);
        if (Array.isArray(lastJson?.data)) candidates.push(...lastJson.data);
        if (lastJson?.data && typeof lastJson.data === "object" && !Array.isArray(lastJson.data)) {
            candidates.push(lastJson.data);
        }
        if (lastJson && typeof lastJson === "object" && !Array.isArray(lastJson)) {
            candidates.push(lastJson);
        }

        const fallbackName = fallback.productName ?? "";
        const fallbackMrp = fallback.mrp ?? "0.00";
        const fallbackSale = fallback.saleAmount ?? "0.00";

        return candidates
            .map((p, i) => {
                const imgSrc = resolveQrSrc(p);
                const batchId = p?.batch_id ?? p?.batchId ?? lastJson?.batch_id ?? lastJson?.batchId ?? "";
                const qrCode = p?.qr_code ?? p?.qrCode ?? p?.code ?? "";
                const productName = p?.product_name ?? p?.productName ?? fallbackName;
                const mrp = p?.mrp ?? fallbackMrp;
                const saleAmount = p?.sale_amount ?? p?.saleAmount ?? fallbackSale;
                return {
                    index: i + 1,
                    batchId,
                    qrCode: qrCode || (imgSrc ? `QR-${i + 1}` : ""),
                    productName,
                    mrp,
                    saleAmount,
                    imgSrc
                };
            })
            .filter((it) => it.imgSrc || it.qrCode);
    }

    function mapBatchProductsToItems(list, batchId, fallbackName = "", fallbackMrp = "0.00", fallbackSale = "0.00") {
        return (Array.isArray(list) ? list : []).map((p, i) => ({
            index: i + 1,
            batchId: p.batchId ?? p.batch_id ?? batchId,
            qrCode: p.qrCode ?? p.qr_code ?? `QR-${i + 1}`,
            productName: p.productName ?? p.product_name ?? fallbackName,
            mrp: p.mrp ?? fallbackMrp,
            saleAmount: p.saleAmount ?? p.sale_amount ?? fallbackSale,
            imgSrc: resolveQrSrc(p)
        }));
    }

    function buildStickerCardsHtml(items, batchId) {
        if (!Array.isArray(items) || !items.length) {
            return `<div class="no-img">No QR images found for batch ${escapeHtml(batchId)}.</div>`;
        }
        return items.map((it) => `
            <div class="qr-sticker">
                ${it.imgSrc
                    ? `<img src="${escapeHtml(it.imgSrc)}" alt="${escapeHtml(it.qrCode)}">`
                    : `<div class="no-img">No QR Image</div>`}
                <div class="p-name">${escapeHtml(it.productName)}</div>
                <div class="p-code">${escapeHtml(it.qrCode)}</div>
                <div class="p-price">MRP: ₹${escapeHtml(it.mrp)} | Sale: ₹${escapeHtml(it.saleAmount)}</div>
            </div>`).join("");
    }

    const ALERT_THEMES = {
        info: {
            accent: "#2563eb",
            badgeBg: "#eff6ff",
            badgeText: "#1d4ed8",
            icon: "i",
            title: "Notice"
        },
        success: {
            accent: "#16a34a",
            badgeBg: "#f0fdf4",
            badgeText: "#15803d",
            icon: "✓",
            title: "Success"
        },
        warning: {
            accent: "#d97706",
            badgeBg: "#fffbeb",
            badgeText: "#b45309",
            icon: "!",
            title: "Warning"
        },
        error: {
            accent: "#dc2626",
            badgeBg: "#fef2f2",
            badgeText: "#b91c1c",
            icon: "×",
            title: "Error"
        }
    };

    function ensureMyAlertStyles() {
        if (document.getElementById("cmartMyAlertStyle")) return;
        const style = document.createElement("style");
        style.id = "cmartMyAlertStyle";
        style.textContent = `
            #cmartMyAlertModal {
                position: fixed;
                inset: 0;
                z-index: 100000;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 16px;
                background: rgba(15, 23, 42, 0.52);
                backdrop-filter: blur(2px);
                opacity: 0;
                transition: opacity 0.16s ease;
                font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
            }
            #cmartMyAlertModal.is-open { opacity: 1; }
            #cmartMyAlertModal .cmart-alert-card {
                width: 100%;
                max-width: 440px;
                background: #ffffff;
                border-radius: 12px;
                border: 1px solid #e2e8f0;
                box-shadow: 0 20px 45px rgba(15, 23, 42, 0.24);
                overflow: hidden;
                transform: translateY(8px) scale(0.98);
                transition: transform 0.16s ease;
            }
            #cmartMyAlertModal.is-open .cmart-alert-card { transform: translateY(0) scale(1); }
            #cmartMyAlertModal .cmart-alert-bar { height: 4px; background: var(--cmart-accent, #2563eb); }
            #cmartMyAlertModal .cmart-alert-body {
                display: flex;
                gap: 14px;
                align-items: flex-start;
                padding: 20px 22px 14px;
            }
            #cmartMyAlertModal .cmart-alert-icon {
                flex: 0 0 36px;
                height: 36px;
                border-radius: 999px;
                display: grid;
                place-items: center;
                font-weight: 700;
                font-size: 18px;
                background: var(--cmart-badge-bg, #eff6ff);
                color: var(--cmart-badge-text, #1d4ed8);
            }
            #cmartMyAlertModal .cmart-alert-content { min-width: 0; flex: 1; }
            #cmartMyAlertModal .cmart-alert-title { margin: 0 0 4px; font-size: 16px; font-weight: 700; color: #0f172a; }
            #cmartMyAlertModal .cmart-alert-msg {
                margin: 0;
                font-size: 14px;
                line-height: 1.5;
                color: #334155;
                white-space: pre-line;
                word-break: break-word;
            }
            #cmartMyAlertModal .cmart-alert-footer {
                display: flex;
                justify-content: flex-end;
                padding: 12px 22px 18px;
                background: #f8fafc;
                border-top: 1px solid #f1f5f9;
            }
            #cmartMyAlertModal .cmart-alert-ok {
                appearance: none;
                border: 0;
                border-radius: 8px;
                padding: 8px 22px;
                font-size: 14px;
                font-weight: 600;
                color: #ffffff;
                background: var(--cmart-accent, #2563eb);
                cursor: pointer;
            }
        `;
        document.head.appendChild(style);
    }

    function myalert(input, type = "info") {
        const opts = typeof input === "object" && input !== null
            ? input
            : { message: input, type };

        const variant = ALERT_THEMES[opts.type] ? opts.type : "info";
        const theme = ALERT_THEMES[variant];
        const message = opts.message == null ? "" : String(opts.message);
        const title = opts.title || theme.title;
        const okText = opts.okText || "OK";

        if (!document.body) {
            window.alert(message);
            return Promise.resolve();
        }

        ensureMyAlertStyles();
        removeOverlay("cmartMyAlertModal");

        return new Promise((resolve) => {
            const backdrop = document.createElement("div");
            backdrop.id = "cmartMyAlertModal";
            backdrop.setAttribute("role", "dialog");
            backdrop.setAttribute("aria-modal", "true");
            backdrop.style.setProperty("--cmart-accent", theme.accent);
            backdrop.style.setProperty("--cmart-badge-bg", theme.badgeBg);
            backdrop.style.setProperty("--cmart-badge-text", theme.badgeText);

            const card = document.createElement("div");
            card.className = "cmart-alert-card";

            const bar = document.createElement("div");
            bar.className = "cmart-alert-bar";

            const body = document.createElement("div");
            body.className = "cmart-alert-body";

            const icon = document.createElement("div");
            icon.className = "cmart-alert-icon";
            icon.textContent = theme.icon;

            const content = document.createElement("div");
            content.className = "cmart-alert-content";

            const titleEl = document.createElement("h3");
            titleEl.className = "cmart-alert-title";
            titleEl.textContent = title;

            const msgEl = document.createElement("p");
            msgEl.className = "cmart-alert-msg";
            msgEl.textContent = message;

            content.append(titleEl, msgEl);
            body.append(icon, content);

            const footer = document.createElement("div");
            footer.className = "cmart-alert-footer";

            const okBtn = document.createElement("button");
            okBtn.type = "button";
            okBtn.id = "cmartMyAlertOk";
            okBtn.className = "cmart-alert-ok";
            okBtn.textContent = okText;

            footer.appendChild(okBtn);
            card.append(bar, body, footer);
            backdrop.appendChild(card);
            document.body.appendChild(backdrop);

            let finished = false;
            const finish = () => {
                if (finished) return;
                finished = true;
                document.removeEventListener("keydown", onKeyDown);
                backdrop.classList.remove("is-open");
                setTimeout(() => {
                    backdrop.remove();
                    resolve();
                }, 150);
            };

            const onKeyDown = (e) => {
                if (e.key === "Escape" || e.key === "Enter") {
                    e.preventDefault();
                    finish();
                }
            };

            okBtn.addEventListener("click", finish);
            backdrop.addEventListener("click", (e) => {
                if (e.target === backdrop) finish();
            });
            document.addEventListener("keydown", onKeyDown);

            requestAnimationFrame(() => {
                backdrop.classList.add("is-open");
                okBtn.focus();
            });
        });
    }

    function notifyAlert(message, type = "info", title = "") {
        const msg = String(message ?? "").trim();
        return myalert({
            title: title || undefined,
            message: msg,
            type
        });
    }

    async function handlePayloadNotice(payload, fallbackTitle = "Notice") {
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
        const notice = typeof payload.notice === "string" ? payload.notice.trim() : "";
        if (!notice && !payload.truncated) return false;

        hideWaitingCircle();
        const message = notice
            || `Showing first ${payload.maxRows ?? ""} of ${payload.totalCount ?? ""} records. Apply filters to narrow results.`;
        await myalert({
            title: payload.truncated ? "Result Limit Notice" : fallbackTitle,
            message,
            type: payload.alertType || "info"
        });
        return true;
    }

    function openBillImagePrintModal({
        modalId = "cmartBillImageModal",
        billNo = "-",
        username = "-",
        productName = "-",
        imgSrc = ""
    } = {}) {
        removeOverlay(modalId);

        const backdrop = document.createElement("div");
        backdrop.id = modalId;
        backdrop.style.cssText =
            "position:fixed;inset:0;background:rgba(15,23,42,0.68);display:flex;" +
            "align-items:center;justify-content:center;z-index:100001;padding:16px;";

        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;width:100%;max-width:760px;border-radius:10px;padding:18px 20px;box-shadow:0 20px 45px rgba(0,0,0,0.35);max-height:92vh;display:flex;flex-direction:column;gap:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
                    <h3 style="margin:0;font-size:17px;font-weight:700;">Bill Image — ${escapeHtml(billNo)}</h3>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <button type="button" data-action="print" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:7px 14px;font-weight:600;cursor:pointer;">Print Bill</button>
                        <button type="button" data-action="close" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
                    </div>
                </div>
                <div style="font-size:12.5px;color:#334155;display:flex;gap:16px;flex-wrap:wrap;">
                    <span><strong>Bill No:</strong> ${escapeHtml(billNo)}</span>
                    <span><strong>Username:</strong> ${escapeHtml(username)}</span>
                    <span><strong>Product:</strong> ${escapeHtml(productName)}</span>
                </div>
                <div style="overflow:auto;border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#f8fafc;text-align:center;min-height:240px;display:flex;align-items:center;justify-content:center;">
                    ${imgSrc
                        ? `<img src="${escapeHtml(imgSrc)}" alt="Bill ${escapeHtml(billNo)}" style="max-width:100%;max-height:68vh;object-fit:contain;background:#fff;border:1px solid #e2e8f0;">`
                        : `<div style="color:#64748b;font-size:13.5px;">Bill image not available for Bill No: ${escapeHtml(billNo)}.</div>`}
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);

        const close = () => backdrop.remove();
        backdrop.querySelector('[data-action="close"]')?.addEventListener("click", close);
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) close();
        });
        backdrop.querySelector('[data-action="print"]')?.addEventListener("click", () => {
            if (!imgSrc) {
                myalert({ title: "Print Bill", message: "No bill image available to print.", type: "info" });
                return;
            }
            const win = window.open("", "_blank", "width=900,height=760");
            if (!win) {
                myalert({ title: "Popup Blocked", message: "Please allow popups to print the bill image.", type: "warning" });
                return;
            }
            win.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Bill - ${escapeHtml(billNo)}</title>
                    <style>
                        @page { size: A4 portrait; margin: 10mm; }
                        body { margin: 0; font-family: Arial, sans-serif; text-align: center; color: #0f172a; }
                        .head { font-size: 13px; font-weight: 700; margin-bottom: 10px; }
                        img { max-width: 100%; max-height: 92vh; object-fit: contain; }
                    </style>
                </head>
                <body>
                    <div class="head">Bill No: ${escapeHtml(billNo)} | User: ${escapeHtml(username)}</div>
                    <img src="${escapeHtml(imgSrc)}" alt="Bill ${escapeHtml(billNo)}">
                    <script>window.onload = () => { window.print(); };<\/script>
                </body>
                </html>
            `);
            win.document.close();
        });
    }

    function openQrPrintWindow(batchId, items) {
        const cardsHtml = buildStickerCardsHtml(items, batchId);
        const win = window.open("", "_blank", "width=960,height=720");
        if (!win) {
            notifyAlert("Please allow popups in your browser to print QR images.", "warning", "Popup Blocked");
            return false;
        }
        win.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Print QR - ${escapeHtml(batchId)}</title>
                <style>
                    @page { size: A4 portrait; margin: 10mm; }
                    body { font-family: Arial, sans-serif; margin: 0; background: #fff; color: #0f172a; }
                    .sheet-head { font-size: 13px; font-weight: 700; margin-bottom: 10px; }
                    .sheet-grid { display: flex; flex-wrap: wrap; gap: 8px; }
                    .qr-sticker {
                        width: 46mm;
                        border: 1px dashed #94a3b8;
                        border-radius: 6px;
                        padding: 6px;
                        text-align: center;
                        page-break-inside: avoid;
                        break-inside: avoid;
                    }
                    .qr-sticker img { width: 34mm; height: 34mm; object-fit: contain; display: block; margin: 0 auto 4px; }
                    .p-name { font-size: 11px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                    .p-code { font-size: 9.5px; color: #334155; overflow-wrap: anywhere; }
                    .p-price { font-size: 10px; font-weight: 600; margin-top: 2px; }
                    .no-img { font-size: 12px; color: #475569; padding: 16px; }
                </style>
            </head>
            <body>
                <div class="sheet-head">Batch: ${escapeHtml(batchId)}</div>
                <div class="sheet-grid">${cardsHtml}</div>
                <script>window.onload = () => { window.print(); };<\/script>
            </body>
            </html>
        `);
        win.document.close();
        return true;
    }

    function attachTableSortAndPagination({
        table,
        tbody,
        pagerEl,
        rows = [],
        renderRow,
        emptyHtml = "",
        pageSize = 20,
        defaultSortKey = null,
        defaultSortDir = "asc"
    } = {}) {
        if (!table || !tbody || typeof renderRow !== "function") return null;

        const state = {
            rows: Array.isArray(rows) ? rows.slice() : [],
            page: 1,
            pageSize: Math.max(1, Number(pageSize) || 20),
            sortKey: defaultSortKey,
            sortDir: defaultSortDir === "desc" ? "desc" : "asc"
        };

        const headers = Array.from(table.querySelectorAll("thead th[data-sort-key]"));

        function compareValues(a, b, key, type, dir) {
            const va = a?.[key];
            const vb = b?.[key];
            if (va == null && vb == null) return 0;
            if (va == null) return 1;
            if (vb == null) return -1;

            let cmp = 0;
            if (type === "number") {
                cmp = (Number(va) || 0) - (Number(vb) || 0);
            } else if (type === "date") {
                cmp = (Date.parse(va) || 0) - (Date.parse(vb) || 0);
            } else {
                cmp = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" });
            }
            return dir === "desc" ? -cmp : cmp;
        }

        function updateHeaderIndicators() {
            headers.forEach((th) => {
                const key = th.dataset.sortKey;
                th.classList.remove("sort-asc", "sort-desc");
                if (key === state.sortKey) {
                    th.classList.add(state.sortDir === "desc" ? "sort-desc" : "sort-asc");
                }
            });
        }

        function renderPager(totalRows, totalPages) {
            if (!pagerEl) return;
            if (totalRows <= state.pageSize) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
                return;
            }

            const start = (state.page - 1) * state.pageSize + 1;
            const end = Math.min(totalRows, state.page * state.pageSize);
            pagerEl.style.display = "flex";
            pagerEl.innerHTML = `
                <span class="cmart-pager-info">Showing ${start}-${end} of ${totalRows}</span>
                <div class="cmart-pager-btns">
                    <button type="button" data-page="prev" ${state.page <= 1 ? "disabled" : ""}>Prev</button>
                    <span class="cmart-pager-current">Page ${state.page} / ${totalPages}</span>
                    <button type="button" data-page="next" ${state.page >= totalPages ? "disabled" : ""}>Next</button>
                </div>
            `;

            pagerEl.querySelector('[data-page="prev"]')?.addEventListener("click", () => {
                if (state.page > 1) {
                    state.page -= 1;
                    draw();
                }
            });

            pagerEl.querySelector('[data-page="next"]')?.addEventListener("click", () => {
                if (state.page < totalPages) {
                    state.page += 1;
                    draw();
                }
            });
        }

        function draw() {
            let working = state.rows.slice();
            if (state.sortKey) {
                const th = headers.find((h) => h.dataset.sortKey === state.sortKey);
                const type = th?.dataset.sortType || "string";
                working.sort((a, b) => compareValues(a, b, state.sortKey, type, state.sortDir));
            }

            const totalRows = working.length;
            if (!totalRows) {
                if (emptyHtml) {
                    tbody.innerHTML = emptyHtml;
                } else {
                    const colCount = table.querySelectorAll("thead th").length || 1;
                    tbody.innerHTML = `<tr><td colspan="${colCount}">No records found.</td></tr>`;
                }
                updateHeaderIndicators();
                renderPager(0, 1);
                return;
            }

            const shouldPaginate = totalRows > state.pageSize;
            const totalPages = shouldPaginate ? Math.ceil(totalRows / state.pageSize) : 1;
            if (state.page > totalPages) state.page = totalPages;

            const startIdx = shouldPaginate ? (state.page - 1) * state.pageSize : 0;
            const slice = shouldPaginate ? working.slice(startIdx, startIdx + state.pageSize) : working;

            tbody.innerHTML = "";
            slice.forEach((row, idx) => {
                const tr = renderRow(row, startIdx + idx);
                if (tr) tbody.appendChild(tr);
            });

            updateHeaderIndicators();
            renderPager(totalRows, totalPages);
        }

        headers.forEach((th) => {
            th.style.cursor = "pointer";
            th.addEventListener("click", () => {
                const key = th.dataset.sortKey;
                if (state.sortKey === key) {
                    state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
                } else {
                    state.sortKey = key;
                    state.sortDir = "asc";
                }
                state.page = 1;
                draw();
            });
        });

        draw();

        return {
            setRows(nextRows) {
                state.rows = Array.isArray(nextRows) ? nextRows.slice() : [];
                state.page = 1;
                draw();
            },
            getState() {
                return { ...state };
            }
        };
    }

    function parseNumericValue(val) {
        if (typeof val === "number") return Number.isFinite(val) ? val : 0;
        const cleaned = String(val ?? "").replace(/[₹,\s]/g, "").trim();
        const num = Number(cleaned);
        return Number.isFinite(num) ? num : 0;
    }

    function renderTableSummaryFooter({ table, tfoot, rows = [], columns = [] } = {}) {
        const foot = tfoot || table?.querySelector("tfoot");
        if (!foot) return;

        const list = Array.isArray(rows) ? rows : [];
        if (!list.length || !Array.isArray(columns) || !columns.length) {
            foot.innerHTML = "";
            return;
        }

        const cellsHtml = columns.map((col) => {
            const alignStyle = col.align ? `text-align:${escapeHtml(col.align)};` : "";
            const styleAttr = alignStyle ? ` style="${alignStyle}"` : "";

            if (col.type === "sum") {
                const total = list.reduce((acc, r) => acc + parseNumericValue(r?.[col.key]), 0);
                const decimals = Number.isInteger(col.decimals) ? col.decimals : 2;
                const formatted = total.toFixed(decimals);
                return `<td${styleAttr}>${escapeHtml(col.prefix ?? "")}${escapeHtml(formatted)}${escapeHtml(col.suffix ?? "")}</td>`;
            }

            if (col.type === "distinct") {
                const uniqueVals = new Set(
                    list
                        .map((r) => String(r?.[col.key] ?? "").trim())
                        .filter(Boolean)
                );
                const suffix = col.suffix ?? " distinct";
                return `<td${styleAttr}>${escapeHtml(col.prefix ?? "")}${uniqueVals.size}${escapeHtml(suffix)}</td>`;
            }

            if (col.type === "custom" && typeof col.render === "function") {
                return `<td${styleAttr}>${col.render(list)}</td>`;
            }

            return `<td${styleAttr}>${escapeHtml(col.text ?? "")}</td>`;
        }).join("");

        foot.innerHTML = `<tr>${cellsHtml}</tr>`;
    }

    function showConfirmSavePopup({
        title = "Confirm Save",
        message = "Do you want to save product?",
        okText = "OK",
        cancelText = "Cancel"
    } = {}) {
        return new Promise((resolve) => {
            removeOverlay("cmartConfirmModal");

            const backdrop = document.createElement("div");
            backdrop.id = "cmartConfirmModal";
            backdrop.style.cssText =
                "position:fixed;inset:0;background:rgba(15,23,42,0.55);display:flex;" +
                "align-items:center;justify-content:center;z-index:99999;padding:16px;";

            const box = document.createElement("div");
            box.style.cssText =
                "background:#fff;color:#0f172a;max-width:400px;width:100%;border-radius:10px;" +
                "padding:22px;box-shadow:0 16px 36px rgba(0,0,0,0.28);text-align:center;";

            box.innerHTML = `
                <h3 style="margin:0 0 10px 0;font-size:18px;font-weight:700;">${escapeHtml(title)}</h3>
                <p style="margin:0 0 20px 0;font-size:14.5px;color:#334155;">${escapeHtml(message)}</p>
                <div style="display:flex;justify-content:center;gap:12px;">
                    <button type="button" id="cmartConfirmOk" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:9px 24px;font-weight:600;cursor:pointer;">${escapeHtml(okText)}</button>
                    <button type="button" id="cmartConfirmCancel" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:9px 20px;font-weight:600;cursor:pointer;">${escapeHtml(cancelText)}</button>
                </div>
            `;

            backdrop.appendChild(box);
            document.body.appendChild(backdrop);

            const finish = (val) => {
                backdrop.remove();
                resolve(val);
            };

            box.querySelector("#cmartConfirmOk").addEventListener("click", () => finish(true));
            box.querySelector("#cmartConfirmCancel").addEventListener("click", () => finish(false));
            backdrop.addEventListener("click", (e) => {
                if (e.target === backdrop) finish(false);
            });
        });
    }

    function showWaitingCircle(text = "Please wait...") {
        removeOverlay("cmartWaitingModal");

        if (!document.getElementById("cmartSpinnerStyle")) {
            const style = document.createElement("style");
            style.id = "cmartSpinnerStyle";
            style.textContent = `@keyframes cmartSpin{to{transform:rotate(360deg);}}`;
            document.head.appendChild(style);
        }

        const backdrop = document.createElement("div");
        backdrop.id = "cmartWaitingModal";
        backdrop.style.cssText =
            "position:fixed;top:0;left:0;right:0;bottom:0;width:100vw;height:100vh;" +
            "background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;" +
            "z-index:99999;padding:16px;margin:0;";

        backdrop.innerHTML = `
            <div style="background:#fff;color:#0f172a;border-radius:12px;padding:24px 32px;box-shadow:0 16px 36px rgba(0,0,0,0.28);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-width:240px;">
                <div style="width:48px;height:48px;border:5px solid #cbd5e1;border-top-color:#2563eb;border-radius:50%;animation:cmartSpin 0.75s linear infinite;"></div>
                <div style="font-size:13.5px;font-weight:600;color:#1e293b;text-align:center;">${escapeHtml(text)}</div>
            </div>
        `;
        document.body.appendChild(backdrop);
    }

    function hideWaitingCircle() {
        removeOverlay("cmartWaitingModal");
    }

    function showSavedSuccessPopup(batchId = "", onOk = null, {
        title = "Saved Successfully",
        message = "Saved product - Save Successfully!!",
        okText = "OK"
    } = {}) {
        removeOverlay("cmartSuccessModal");

        const backdrop = document.createElement("div");
        backdrop.id = "cmartSuccessModal";
        backdrop.style.cssText =
            "position:fixed;inset:0;background:rgba(15,23,42,0.55);display:flex;" +
            "align-items:center;justify-content:center;z-index:99999;padding:16px;";

        const box = document.createElement("div");
        box.style.cssText =
            "background:#fff;color:#0f172a;max-width:440px;width:100%;border-radius:10px;" +
            "padding:22px;box-shadow:0 16px 36px rgba(0,0,0,0.28);text-align:center;";

        box.innerHTML = `
            <h3 style="margin:0 0 10px 0;font-size:18px;font-weight:700;color:#15803d;">${escapeHtml(title)}</h3>
            <p style="margin:0 0 6px 0;font-size:14.5px;font-weight:600;">${escapeHtml(message)}</p>
            ${batchId ? `<p style="margin:0 0 18px 0;font-size:13px;color:#475569;">Batch ID: ${escapeHtml(batchId)}</p>` : `<div style="height:12px;"></div>`}
            <button type="button" id="cmartSuccessOk" style="background:#16a34a;color:#fff;border:none;border-radius:6px;padding:9px 26px;font-weight:600;cursor:pointer;">${escapeHtml(okText)}</button>
        `;

        backdrop.appendChild(box);
        document.body.appendChild(backdrop);

        box.querySelector("#cmartSuccessOk").addEventListener("click", () => {
            backdrop.remove();
            if (typeof onOk === "function") onOk();
        });
    }

    function showBarcodeValidationPopup(title, message) {
        removeOverlay("cmartValidationModal");

        const backdrop = document.createElement("div");
        backdrop.id = "cmartValidationModal";
        backdrop.style.cssText =
            "position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;" +
            "align-items:center;justify-content:center;z-index:99999;padding:16px;";

        const box = document.createElement("div");
        box.style.cssText =
            "background:#fff;color:#111827;max-width:540px;width:100%;border-radius:8px;" +
            "padding:20px;box-shadow:0 12px 30px rgba(0,0,0,0.25);";

        const heading = document.createElement("h3");
        heading.textContent = title;
        heading.style.cssText = "margin:0 0 12px 0;font-size:18px;font-weight:700;color:#b91c1c;";

        const body = document.createElement("pre");
        body.textContent = message;
        body.style.cssText = "margin:0 0 18px 0;white-space:pre-wrap;font-family:inherit;font-size:13.5px;line-height:1.55;";

        const okBtn = document.createElement("button");
        okBtn.type = "button";
        okBtn.textContent = "OK";
        okBtn.style.cssText = "background:#2563eb;color:#fff;border:none;border-radius:6px;padding:8px 20px;font-weight:600;cursor:pointer;float:right;";

        okBtn.addEventListener("click", () => backdrop.remove());
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) backdrop.remove();
        });

        box.appendChild(heading);
        box.appendChild(body);
        box.appendChild(okBtn);
        backdrop.appendChild(box);
        document.body.appendChild(backdrop);
    }

    const commonApi = {
        escapeHtml,
        removeOverlay,
        setFieldValue,
        setFieldText,
        toDatetimeLocal,
        toNum,
        formatLocalDate,
        toList,
        unwrapRows,
        averageNumericColumn,
        resolveDateRange,
        resolveQrSrc,
        resolveBillImageSrc,
        fetchJsonSafe,
        extractServerErrorMessage,
        extractRawList,
        extractQrItems,
        normalizeItemsFromLastPayload,
        mapBatchProductsToItems,
        buildStickerCardsHtml,
        openBillImagePrintModal,
        openQrPrintWindow,
        myalert,
        notifyAlert,
        handlePayloadNotice,
        attachTableSortAndPagination,
        renderTableSummaryFooter,
        showConfirmSavePopup,
        showWaitingCircle,
        hideWaitingCircle,
        showSavedSuccessPopup,
        showBarcodeValidationPopup
    };

    window.CmartCommon = commonApi;
    Object.assign(window, commonApi);
})();
