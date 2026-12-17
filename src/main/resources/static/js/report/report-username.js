(() => {
    const tbody = document.getElementById("repUsrTableBody");
    if (!tbody) return;

    const USERNAME_DD_ID = "repUsrFilterDd";
    let allRows = [];
    let usernameDropdown = null;

    function escapeHtml(val) {
        return String(val ?? "N/A")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function renderRows(rows) {
        const list = Array.isArray(rows) ? rows : [];
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8">No usernames found.</td></tr>`;
            return;
        }

        tbody.innerHTML = list.map((r) => `
            <tr>
                <td>${escapeHtml(r.username)}</td>
                <td>${escapeHtml(r.emailId ?? r.email_id)}</td>
                <td>${escapeHtml(r.location)}</td>
                <td>${escapeHtml(r.status)}</td>
                <td>${escapeHtml(r.createdBy ?? r.created_by)}</td>
                <td>${escapeHtml(r.createdTime ?? r.created_datetime)}</td>
                <td>${escapeHtml(r.updatedBy ?? r.updated_by)}</td>
                <td>${escapeHtml(r.updatedTime ?? r.updated_datetime)}</td>
            </tr>
        `).join("");
    }

    function buildDropdownItems(rows) {
        const seen = new Set();
        const items = [];
        for (const r of (rows || [])) {
            const name = String(r.username ?? r.emailId ?? "").trim();
            if (!name || seen.has(name.toLowerCase())) continue;
            seen.add(name.toLowerCase());
            items.push({ value: name, label: name });
        }
        return items;
    }

    function mountOrReloadUsernameDropdown(rows, selectedVal = "") {
        const items = buildDropdownItems(rows);
        if (!window.CmartDropdown) return;

        if (!usernameDropdown) {
            usernameDropdown = window.CmartDropdown.create({
                id: USERNAME_DD_ID,
                containerId: USERNAME_DD_ID,
                placeholder: "-- All Usernames --",
                searchPlaceholder: "Search username...",
                items,
                selectedValue: selectedVal,
                onChange: (_selectedItem, chosenValue) => {
                    if (!chosenValue) {
                        renderRows(allRows);
                    } else {
                        const filtered = allRows.filter(
                            (r) => String(r.username ?? r.emailId ?? "").trim() === chosenValue
                        );
                        renderRows(filtered);
                    }
                }
            });
        } else {
            usernameDropdown.reload(items, selectedVal);
        }
    }

    async function loadUsernamesReport() {
        console.log("USERNAME_REPORT_REQUEST => GET /api/users");
        try {
            const res = await fetch("/api/users", {
                method: "GET",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            });

            const rawText = await res.text();
            let parsed = rawText;
            try {
                parsed = rawText ? JSON.parse(rawText) : [];
            } catch (_) {}

            console.log("USERNAME_REPORT_RESPONSE (status " + res.status + ") =>", parsed);

            if (!res.ok) {
                tbody.innerHTML = `<tr><td colspan="8">Failed to load usernames (${res.status}).</td></tr>`;
                return;
            }

            allRows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.data) ? parsed.data : []);
            renderRows(allRows);
            mountOrReloadUsernameDropdown(allRows, usernameDropdown ? usernameDropdown.getValue() : "");
        } catch (err) {
            console.error("USERNAME_REPORT_ERROR =>", err);
            tbody.innerHTML = `<tr><td colspan="8">Error loading usernames.</td></tr>`;
        }
    }

    window.reloadUsernameReportDropdown = (freshRows, selectedVal = "") => {
        allRows = Array.isArray(freshRows) ? freshRows : allRows;
        mountOrReloadUsernameDropdown(allRows, selectedVal);
    };

    loadUsernamesReport();
})();
