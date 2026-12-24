(() => {
    const cityEl = document.getElementById("repCity");
    const stateEl = document.getElementById("repState");
    const districtEl = document.getElementById("repDistrict");
    const pincodeEl = document.getElementById("repPincode");
    const statusEl = document.getElementById("repStatus");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tableEl = document.getElementById("locReportTable");
    const tbody = document.getElementById("locReportTableBody");
    const pagerEl = document.getElementById("locReportPager");

    const esc = typeof escapeHtml === "function"
        ? escapeHtml
        : (v) => String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

    const sortState = {
        key: "locationId",
        dir: "desc"
    };
    let allRows = [];
    let currentPage = 1;
    const PAGE_SIZE = 20;

    function normalizeRow(r) {
        const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
        return {
            locationId: r.locationId ?? r.location_id ?? "",
            country: r.country ?? "",
            state: r.state ?? "",
            district: r.district ?? "",
            city: r.city ?? "",
            pincode: r.pincode ?? "",
            localArea: r.localArea ?? r.local_area ?? "",
            active,
            status: active ? "Active" : "Inactive",
            createdByName: r.createdByName ?? r.createdBy ?? "",
            createdAt: r.createdAt ?? r.created_at ?? ""
        };
    }

    function compareRows(a, b, key, type, dir) {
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

    function updateSortHeaders() {
        if (!tableEl) return;
        tableEl.querySelectorAll("thead th[data-sort-key]").forEach((th) => {
            th.classList.remove("sort-asc", "sort-desc");
            if (th.dataset.sortKey === sortState.key) {
                th.classList.add(sortState.dir === "desc" ? "sort-desc" : "sort-asc");
            }
        });
    }

    function renderPager(totalRows, totalPages) {
        if (!pagerEl) return;
        if (totalRows <= PAGE_SIZE) {
            pagerEl.innerHTML = "";
            pagerEl.style.display = "none";
            return;
        }

        const start = (currentPage - 1) * PAGE_SIZE + 1;
        const end = Math.min(totalRows, currentPage * PAGE_SIZE);
        pagerEl.style.display = "flex";
        pagerEl.innerHTML = `
            <span>Showing ${start}-${end} of ${totalRows}</span>
            <div class="loc-rep-pager-btns">
                <button type="button" data-page="prev" ${currentPage <= 1 ? "disabled" : ""}>Prev</button>
                <span>Page ${currentPage} / ${totalPages}</span>
                <button type="button" data-page="next" ${currentPage >= totalPages ? "disabled" : ""}>Next</button>
            </div>
        `;

        pagerEl.querySelector('[data-page="prev"]')?.addEventListener("click", () => {
            if (currentPage > 1) {
                currentPage -= 1;
                paintTable();
            }
        });
        pagerEl.querySelector('[data-page="next"]')?.addEventListener("click", () => {
            if (currentPage < totalPages) {
                currentPage += 1;
                paintTable();
            }
        });
    }

    function paintTable() {
        if (!tbody) return;
        if (!allRows.length) {
            tbody.innerHTML = `<tr><td colspan="11">No location records found.</td></tr>`;
            renderPager(0, 1);
            updateSortHeaders();
            return;
        }

        const th = tableEl?.querySelector(`thead th[data-sort-key="${sortState.key}"]`);
        const sortType = th?.dataset.sortType || "string";
        const sorted = allRows.slice().sort((a, b) => compareRows(a, b, sortState.key, sortType, sortState.dir));

        const totalRows = sorted.length;
        const shouldPaginate = totalRows > PAGE_SIZE;
        const totalPages = shouldPaginate ? Math.ceil(totalRows / PAGE_SIZE) : 1;
        if (currentPage > totalPages) currentPage = totalPages;

        const startIdx = shouldPaginate ? (currentPage - 1) * PAGE_SIZE : 0;
        const pageRows = shouldPaginate ? sorted.slice(startIdx, startIdx + PAGE_SIZE) : sorted;

        tbody.innerHTML = pageRows.map((r, i) => `
            <tr>
                <td class="num-col">${startIdx + i + 1}</td>
                <td>${esc(r.locationId)}</td>
                <td>${esc(r.country)}</td>
                <td>${esc(r.state)}</td>
                <td>${esc(r.district)}</td>
                <td>${esc(r.city)}</td>
                <td>${esc(r.pincode)}</td>
                <td>${esc(r.localArea)}</td>
                <td><span class="${r.active ? "loc-badge-active" : "loc-badge-inactive"}">${r.status}</span></td>
                <td>${esc(r.createdByName)}</td>
                <td>${esc(r.createdAt)}</td>
            </tr>`).join("");

        updateSortHeaders();
        renderPager(totalRows, totalPages);
    }

    function renderRows(rows) {
        allRows = Array.isArray(rows) ? rows.map(normalizeRow) : [];
        currentPage = 1;
        paintTable();
    }

    async function loadReport() {
        try {
            const qs = new URLSearchParams();
            if (cityEl?.value.trim()) qs.set("city", cityEl.value.trim());
            if (stateEl?.value.trim()) qs.set("state", stateEl.value.trim());
            if (districtEl?.value.trim()) qs.set("district", districtEl.value.trim());
            if (pincodeEl?.value.trim()) qs.set("pincode", pincodeEl.value.trim());
            if (statusEl?.value) qs.set("status", statusEl.value);
            if (fromEl?.value) qs.set("fromDate", fromEl.value);
            if (toEl?.value) qs.set("toDate", toEl.value);

            const url = qs.toString() ? `/api/locations?${qs.toString()}` : "/api/locations";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = await res.json().catch(() => ({}));
            if (data && data.message && typeof myalert === "function") {
                await myalert({
                    title: data.truncated ? "Result Limit Notice" : "Notice",
                    message: data.message,
                    type: data.truncated ? "warning" : "info"
                });
            }
            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderRows(rows);
        } catch (err) {
            console.error("Location report load failed:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="11">Failed to load locations.</td></tr>`;
        }
    }

    tableEl?.querySelectorAll("thead th[data-sort-key]").forEach((th) => {
        th.addEventListener("click", () => {
            const key = th.dataset.sortKey;
            if (sortState.key === key) {
                sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
            } else {
                sortState.key = key;
                sortState.dir = "asc";
            }
            currentPage = 1;
            paintTable();
        });
    });

    searchBtn?.addEventListener("click", loadReport);
    resetBtn?.addEventListener("click", () => {
        if (cityEl) cityEl.value = "";
        if (stateEl) stateEl.value = "";
        if (districtEl) districtEl.value = "";
        if (pincodeEl) pincodeEl.value = "";
        if (statusEl) statusEl.value = "";
        if (fromEl) fromEl.value = "";
        if (toEl) toEl.value = "";
        loadReport();
    });
    printBtn?.addEventListener("click", () => window.print());

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    loadReport();
})();