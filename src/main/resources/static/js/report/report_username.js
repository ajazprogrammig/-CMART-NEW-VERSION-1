(() => {
    const usernameEl = document.getElementById("repUsername");
    const emailEl = document.getElementById("repEmail");
    const userTypeEl = document.getElementById("repUserType");
    const statusEl = document.getElementById("repStatus");
    const fromEl = document.getElementById("repFromDate");
    const toEl = document.getElementById("repToDate");
    const searchBtn = document.getElementById("repSearchBtn");
    const resetBtn = document.getElementById("repResetBtn");
    const printBtn = document.getElementById("repPrintBtn");
    const tableEl = document.getElementById("usrReportTable");
    const tbody = document.getElementById("usrReportTableBody");
    const pagerEl = document.getElementById("usrReportPager");

    const esc = typeof escapeHtml === "function"
        ? escapeHtml
        : (v) => String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

    let usrTableCtrl = null;

    function normalizeRow(r) {
        const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
        return {
            userid: r.userid ?? r.userId ?? "",
            username: r.username ?? "",
            emailId: r.emailId ?? r.email_id ?? "",
            userTypeName: r.userTypeName ?? r.userType ?? "",
            locationLabel: r.locationLabel ?? r.locationId ?? "",
            active,
            status: active ? "Active" : "Inactive",
            createdByName: r.createdByName ?? r.createdBy ?? "",
            createdAt: r.createdAt ?? r.created_at ?? "",
            updatedByName: r.updatedByName ?? r.updatedBy ?? "",
            updatedAt: r.updatedAt ?? r.updated_at ?? ""
        };
    }

    function renderRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="num-col">${idx + 1}</td>
            <td>${esc(r.userid)}</td>
            <td>${esc(r.username)}</td>
            <td>${esc(r.emailId)}</td>
            <td>${esc(r.userTypeName)}</td>
            <td>${esc(r.locationLabel)}</td>
            <td><span class="${r.active ? "usr-badge-active" : "usr-badge-inactive"}">${r.status}</span></td>
            <td>${esc(r.createdByName)}</td>
            <td>${esc(r.createdAt)}</td>
            <td>${esc(r.updatedByName)}</td>
            <td>${esc(r.updatedAt)}</td>
        `;
        return tr;
    }

    function renderRows(rows) {
        const normalized = Array.isArray(rows) ? rows.map(normalizeRow) : [];
        if (!tableEl || !tbody) return;

        if (typeof attachTableSortAndPagination === "function") {
            if (!usrTableCtrl) {
                usrTableCtrl = attachTableSortAndPagination({
                    table: tableEl,
                    tbody,
                    pagerEl,
                    rows: normalized,
                    pageSize: 20,
                    defaultSortKey: "userid",
                    defaultSortDir: "desc",
                    emptyHtml: `<tr><td colspan="11">No user records found.</td></tr>`,
                    renderRow
                });
            } else {
                usrTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="11">No user records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, i) => renderRow(r, i).outerHTML).join("");
    }

    async function loadUserTypes() {
        try {
            const res = await fetch("/api/usertypes", { credentials: "same-origin" });
            if (!res.ok || !userTypeEl) return;
            const list = await res.json().catch(() => []);
            if (!Array.isArray(list)) return;
            userTypeEl.innerHTML = `<option value="">All User Types</option>` +
                list.map((t) => `<option value="${esc(t.id)}">${esc(t.userType)}</option>`).join("");
        } catch (_) {
        }
    }

    async function loadReport() {
        try {
            const qs = new URLSearchParams();
            if (usernameEl?.value.trim()) qs.set("username", usernameEl.value.trim());
            if (emailEl?.value.trim()) qs.set("email", emailEl.value.trim());
            if (userTypeEl?.value) qs.set("userType", userTypeEl.value);
            if (statusEl?.value) qs.set("status", statusEl.value);
            if (fromEl?.value) qs.set("fromDate", fromEl.value);
            if (toEl?.value) qs.set("toDate", toEl.value);

            const url = qs.toString() ? `/api/users?${qs.toString()}` : "/api/users";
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
            console.error("Username report load failed:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="11">Failed to load users.</td></tr>`;
        }
    }

    searchBtn?.addEventListener("click", loadReport);
    resetBtn?.addEventListener("click", () => {
        if (usernameEl) usernameEl.value = "";
        if (emailEl) emailEl.value = "";
        if (userTypeEl) userTypeEl.value = "";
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

    loadUserTypes();
    loadReport();
})();
