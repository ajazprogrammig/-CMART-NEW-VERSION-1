document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("form") || document.body;
    const searchBtn =
        document.getElementById("searchBtn") ||
        document.getElementById("searchProductBtn") ||
        Array.from(document.querySelectorAll("button")).find((b) =>
            /search/i.test(b.textContent || "")
        );
    const clearBtn =
        document.getElementById("clearBtn") ||
        Array.from(document.querySelectorAll("button")).find((b) =>
            /clear/i.test(b.textContent || "")
        );

    const textInputs = Array.from(
        document.querySelectorAll('input[type="text"], input[type="search"], input[type="number"]')
    );
    const queryInput =
        document.getElementById("searchInput") ||
        document.getElementById("searchQuery") ||
        document.getElementById("productInput") ||
        textInputs[0];

    let statusEl =
        document.getElementById("searchStatus") ||
        document.getElementById("errorBox") ||
        document.getElementById("searchError");
    if (!statusEl && queryInput && queryInput.parentElement) {
        statusEl = document.createElement("div");
        statusEl.id = "searchStatus";
        statusEl.style.marginTop = "12px";
        statusEl.style.padding = "10px 12px";
        statusEl.style.borderRadius = "6px";
        statusEl.style.fontSize = "13px";
        statusEl.style.display = "none";
        queryInput.parentElement.appendChild(statusEl);
    }

    let resultEl =
        document.getElementById("resultContainer") ||
        document.getElementById("resultBox") ||
        document.getElementById("productResult");
    if (!resultEl && statusEl && statusEl.parentElement) {
        resultEl = document.createElement("div");
        resultEl.id = "resultContainer";
        resultEl.style.marginTop = "14px";
        statusEl.parentElement.appendChild(resultEl);
    }

    function getSearchType() {
        const checked = document.querySelector('input[type="radio"]:checked');
        if (!checked) return "name";
        const labelText =
            (checked.closest("label") && checked.closest("label").textContent) ||
            checked.value ||
            checked.id ||
            "";
        const lower = labelText.toLowerCase();
        if (lower.includes("id")) return "id";
        if (lower.includes("qr") || lower.includes("bar")) return "qrcode";
        return "name";
    }

    function showStatus(text, isError = false) {
        if (!statusEl) return;
        statusEl.style.display = "block";
        statusEl.textContent = text;
        statusEl.style.backgroundColor = isError ? "#fee2e2" : "#ecfdf5";
        statusEl.style.color = isError ? "#991b1b" : "#065f46";
        statusEl.style.border = isError ? "1px solid #fca5a5" : "1px solid #6ee7b7";
    }

    function escapeHtml(val) {
        return String(val ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    // Deterministic matrix QR-style pattern data URL (works offline without external library)
    function makeQrDataUrl(text) {
        const value = String(text || "").trim();
        if (!value || value === "-") return "";

        const size = 25;
        const grid = Array.from({ length: size }, () => Array(size).fill(false));

        function drawFinder(r0, c0) {
            for (let r = -1; r <= 7; r++) {
                for (let c = -1; c <= 7; c++) {
                    const rr = r0 + r;
                    const cc = c0 + c;
                    if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
                    const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
                    const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
                    const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
                    grid[rr][cc] = inOuter && (inBorder || inCenter);
                }
            }
        }

        drawFinder(0, 0);
        drawFinder(0, size - 7);
        drawFinder(size - 7, 0);

        let hash = 2166136261;
        for (let i = 0; i < value.length; i++) {
            hash ^= value.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }

        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const inTopLeft = r < 8 && c < 8;
                const inTopRight = r < 8 && c >= size - 8;
                const inBottomLeft = r >= size - 8 && c < 8;
                if (inTopLeft || inTopRight || inBottomLeft) continue;

                hash ^= (r * 31 + c * 17 + value.charCodeAt(c % value.length));
                hash = Math.imul(hash, 16777619);
                grid[r][c] = ((hash >>> ((r + c) % 24)) & 1) === 1;
            }
        }

        const scale = 6;
        const pad = 12;
        const canvas = document.createElement("canvas");
        canvas.width = size * scale + pad * 2;
        canvas.height = size * scale + pad * 2;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#111827";
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (grid[r][c]) {
                    ctx.fillRect(pad + c * scale, pad + r * scale, scale, scale);
                }
            }
        }

        return canvas.toDataURL("image/png");
    }

    function renderProducts(payload) {
        if (!resultEl) return;
        const list = Array.isArray(payload) ? payload : payload ? [payload] : [];
        if (list.length === 0) {
            resultEl.innerHTML = "";
            showStatus("Koi product nahi mila.", true);
            return;
        }

        if (statusEl) statusEl.style.display = "none";

        resultEl.innerHTML = list
            .map((p) => {
                const id = p.productId ?? p.id ?? "-";
                const name = p.productName ?? p.name ?? "-";
                const qr = p.qrCode ?? p.qrcode ?? p.barcodeValue ?? p.barcode ?? p.productCode ?? "-";
                const cat = p.categoryName ?? p.categoryCode ?? p.category ?? "-";
                const brand = p.brandName ?? p.brandCode ?? p.brand ?? "-";
                const mrp = p.mrp ?? "-";
                const sale = p.salePrice ?? p.price ?? "-";
                const qrImgSrc = makeQrDataUrl(qr);

                return `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;border:1px solid #d1d5db;border-radius:8px;padding:14px;margin-bottom:10px;background:#ffffff;">
                        <div>
                            <div style="font-size:16px;font-weight:700;margin-bottom:6px;color:#111827;">
                                ${escapeHtml(name)} <span style="font-size:12px;color:#2563eb;">(ID: ${escapeHtml(id)})</span>
                            </div>
                            <div style="font-size:13px;color:#374151;line-height:1.6;">
                                <strong>QR / Barcode:</strong> ${escapeHtml(qr)} &nbsp;|&nbsp;
                                <strong>Category:</strong> ${escapeHtml(cat)} &nbsp;|&nbsp;
                                <strong>Brand:</strong> ${escapeHtml(brand)}<br>
                                <strong>MRP:</strong> ${escapeHtml(mrp)} &nbsp;|&nbsp;
                                <strong>Sale Price:</strong> ${escapeHtml(sale)}
                            </div>
                        </div>
                        ${
                            qrImgSrc
                                ? `<div style="text-align:center;flex-shrink:0;">
                                       <img src="${qrImgSrc}" alt="QR ${escapeHtml(qr)}" style="width:96px;height:96px;border:1px solid #e5e7eb;border-radius:6px;padding:4px;background:#fff;">
                                       <div style="font-size:11px;color:#4b5563;margin-top:3px;">${escapeHtml(qr)}</div>
                                   </div>`
                                : ""
                        }
                    </div>
                `;
            })
            .join("");
    }

    async function runSearch(event) {
        if (event) event.preventDefault();
        const rawQuery = queryInput ? queryInput.value.trim() : "";
        if (!rawQuery) {
            showStatus("Please search value (Product Name, ID, ya QR Code) daalein.", true);
            return;
        }

        const type = getSearchType();
        showStatus("Searching...");

        try {
            const url = `/api/products/search?type=${encodeURIComponent(type)}&query=${encodeURIComponent(rawQuery)}`;
            let res = await fetch(url, { method: "GET", credentials: "same-origin" });

            if (res.status === 404) {
                const allRes = await fetch("/api/products", { method: "GET", credentials: "same-origin" });
                if (allRes.ok) {
                    const allData = await allRes.json();
                    const qLower = rawQuery.toLowerCase();
                    const filtered = (Array.isArray(allData) ? allData : []).filter((item) => {
                        if (type === "id") {
                            return String(item.productId ?? item.id ?? "") === rawQuery;
                        }
                        if (type === "qrcode") {
                            const qrVal = String(item.qrCode ?? item.qrcode ?? item.barcodeValue ?? item.barcode ?? item.productCode ?? "").toLowerCase();
                            return qrVal.includes(qLower);
                        }
                        const nameVal = String(item.productName ?? item.name ?? "").toLowerCase();
                        return nameVal.includes(qLower);
                    });
                    renderProducts(filtered);
                    return;
                }
            }

            if (!res.ok) {
                const errText = await res.text();
                showStatus(`Search error (${res.status}): ${errText || "Record not found"}`, true);
                if (resultEl) resultEl.innerHTML = "";
                return;
            }

            const data = await res.json();
            renderProducts(data);
        } catch (err) {
            showStatus("Network/API error: " + err.message, true);
        }
    }

    if (form && form.tagName === "FORM") {
        form.addEventListener("submit", runSearch);
    }
    if (searchBtn) {
        searchBtn.addEventListener("click", runSearch);
    }
    if (queryInput) {
        queryInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                runSearch(e);
            }
        });
    }
    if (clearBtn) {
        clearBtn.addEventListener("click", (e) => {
            e.preventDefault();
            if (queryInput) queryInput.value = "";
            if (statusEl) statusEl.style.display = "none";
            if (resultEl) resultEl.innerHTML = "";
        });
    }
});