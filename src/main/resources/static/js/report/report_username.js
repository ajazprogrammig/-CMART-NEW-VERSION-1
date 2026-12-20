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
    const tbody = document.getElementById("usrReportTableBody");

    async function loadUserTypes() {
        try {
            const res = await fetch("/api/usertypes", { credentials: "same-origin" });
            if (!res.ok || !userTypeEl) return;
            const list = await res.json().catch(() => []);
            if (!Array.isArray(list)) return;
            userTypeEl.innerHTML = `<option value="">All User Types</option>` +
                list.map((t) => `<option value="${t.id}">${t.userType}</option>`).join("");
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
            const data = res.ok ? await res.json().catch(() => []) : [];
            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderRows(rows);
        } catch (err) {
            console.error("Username report load failed:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="11">Failed to load users.</td></tr>`;
        }
    }

    function renderRows(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="11">No user records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, i) => {
            const id = r.userid ?? r.userId ?? "";
            const username = r.username ?? "";
            const email = r.emailId ?? r.email_id ?? "";
            const userType = r.userTypeName ?? r.userType ?? "";
            const locationLabel = r.locationLabel ?? r.locationId ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            const createdBy = r.createdByName ?? r.createdBy ?? "";
            const createdAt = r.createdAt ?? r.created_at ?? "";
            const updatedBy = r.updatedByName ?? r.updatedBy ?? "";
            const updatedAt = r.updatedAt ?? r.updated_at ?? "";
            return `
                <tr>
                    <td class="num-col">${i + 1}</td>
                    <td>${id}</td>
                    <td>${username}</td>
                    <td>${email}</td>
                    <td>${userType}</td>
                    <td>${locationLabel}</td>
                    <td><span class="${active ? "usr-badge-active" : "usr-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>${createdBy}</td>
                    <td>${createdAt}</td>
                    <td>${updatedBy}</td>
                    <td>${updatedAt}</td>
                </tr>`;
        }).join("");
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

    document.getElementById("usrRepLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadUserTypes();
    loadReport();
})();
