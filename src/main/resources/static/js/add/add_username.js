(() => {
    const modeAddBtn = document.getElementById("usrModeAddBtn");
    const modeUpdateBtn = document.getElementById("usrModeUpdateBtn");
    const addCard = document.getElementById("usrAddCard");
    const updateSection = document.getElementById("usrUpdateSection");

    const addForm = document.getElementById("usrAddForm");
    const nameInput = document.getElementById("usrNameInput");
    const emailInput = document.getElementById("usrEmailInput");
    const passwordInput = document.getElementById("usrPasswordInput");
    const typeSelect = document.getElementById("usrTypeSelect");
    const locationSelect = document.getElementById("usrLocationSelect");
    const statusSelect = document.getElementById("usrStatusSelect");
    const clearBtn = document.getElementById("usrClearBtn");
    const msgEl = document.getElementById("usrMsg");

    const searchNameEl = document.getElementById("usrSearchName");
    const searchEmailEl = document.getElementById("usrSearchEmail");
    const searchTypeEl = document.getElementById("usrSearchType");
    const searchStatusEl = document.getElementById("usrSearchStatus");
    const reloadBtn = document.getElementById("usrReloadBtn");
    const resetFilterBtn = document.getElementById("usrResetFilterBtn");
    const noticeEl = document.getElementById("usrServerNotice");
    const tableHead = document.querySelector("#usrUpdateTable thead");
    const tbody = document.getElementById("usrUpdateTableBody");
    const pageInfoEl = document.getElementById("usrPageInfo");
    const prevPageBtn = document.getElementById("usrPrevPageBtn");
    const nextPageBtn = document.getElementById("usrNextPageBtn");

    const modal = document.getElementById("usrEditModal");
    const editForm = document.getElementById("usrEditForm");
    const closeModalBtn = document.getElementById("usrCloseModalBtn");
    const cancelModalBtn = document.getElementById("mUserCancelBtn");

    let usersCache = [];
    let allFetchedUsers = [];
    let currentPage = 1;
    let pageLimit = 0; // Server-controlled via Java policy
    let totalServerUsers = 0;
    let hasMoreServerPages = false;
    let sortKey = "id";
    let sortDir = "desc";
    let userTypesMap = new Map();
    let locationsMap = new Map();

    function showMsg(text, isError = false) {
        if (!msgEl) return;
        msgEl.style.display = "block";
        msgEl.classList.toggle("err", !!isError);
        msgEl.textContent = text;
    }

    function hasActiveFilters() {
        return Boolean(
            searchNameEl?.value.trim() ||
            searchEmailEl?.value.trim() ||
            searchTypeEl?.value ||
            searchStatusEl?.value
        );
    }

    function setServerNotice(message, filtered) {
        if (!noticeEl) return;
        if (!filtered && message) {
            noticeEl.textContent = message;
            noticeEl.style.display = "block";
        } else {
            noticeEl.textContent = "";
            noticeEl.style.display = "none";
        }
    }

    async function parseJsonSafe(res) {
        const rawText = await res.text().catch(() => "");
        if (!rawText) return {};
        try {
            return JSON.parse(rawText);
        } catch (_) {
            return { message: rawText };
        }
    }

    function setMode(mode) {
        const isAdd = mode === "add";
        modeAddBtn?.classList.toggle("active", isAdd);
        modeUpdateBtn?.classList.toggle("active", !isAdd);
        modeAddBtn?.setAttribute("aria-pressed", String(isAdd));
        modeUpdateBtn?.setAttribute("aria-pressed", String(!isAdd));

        if (addCard) addCard.style.display = isAdd ? "block" : "none";
        if (updateSection) updateSection.style.display = isAdd ? "none" : "block";
        if (modal) modal.style.display = "none";

        if (!isAdd) {
            fetchUsers(true);
        }
    }

    function populateSelects(types, locations) {
        userTypesMap.clear();
        locationsMap.clear();

        const typeOptions = types.length
            ? types.map((t) => {
                const id = String(t.id ?? t.userTypeId ?? "");
                const label = t.userType ?? t.user_type ?? id;
                if (id) userTypesMap.set(id, label);
                return `<option value="${id}">${label}</option>`;
            }).join("")
            : `<option value="1">Admin</option><option value="2">mpos</option><option value="3">Super Admin</option>`;

        if (!types.length) {
            userTypesMap.set("1", "Admin");
            userTypesMap.set("2", "mpos");
            userTypesMap.set("3", "Super Admin");
        }

        const locOptions = locations.length
            ? locations.map((l) => {
                const id = String(l.locationId ?? l.location_id ?? "");
                const label = [l.localArea ?? l.local_area, l.city, l.state, l.pincode].filter(Boolean).join(", ") || `Location #${id}`;
                if (id) locationsMap.set(id, label);
                return `<option value="${id}">${label}</option>`;
            }).join("")
            : `<option value="1">Location #1</option>`;

        if (typeSelect) typeSelect.innerHTML = typeOptions;
        if (document.getElementById("mUserType")) document.getElementById("mUserType").innerHTML = typeOptions;
        if (searchTypeEl) searchTypeEl.innerHTML = `<option value="">All User Types</option>${typeOptions}`;

        if (locationSelect) locationSelect.innerHTML = locOptions;
        if (document.getElementById("mLocationId")) document.getElementById("mLocationId").innerHTML = locOptions;
    }

    async function loadLookups() {
        let types = [];
        let locations = [];
        try {
            const [typesRes, locsRes] = await Promise.all([
                fetch("/api/usertypes", { credentials: "same-origin" }),
                fetch("/api/locations", { credentials: "same-origin" })
            ]);
            if (typesRes.ok) {
                const tData = await parseJsonSafe(typesRes);
                types = Array.isArray(tData) ? tData : (Array.isArray(tData?.data) ? tData.data : []);
            }
            if (locsRes.ok) {
                const lData = await parseJsonSafe(locsRes);
                locations = Array.isArray(lData) ? lData : (Array.isArray(lData?.data) ? lData.data : []);
            }
        } catch (_) {
        }
        populateSelects(types, locations);
    }

    function getSortValue(row, key) {
        switch (key) {
            case "id":
                return Number(row.userid ?? row.userId ?? row.id ?? 0);
            case "username":
                return String(row.username ?? row.userName ?? "").toLowerCase();
            case "email":
                return String(row.emailId ?? row.email_id ?? row.email ?? "").toLowerCase();
            case "userType": {
                const k = String(row.userType ?? row.user_type ?? "");
                return String(row.userTypeName ?? userTypesMap.get(k) ?? k).toLowerCase();
            }
            case "location": {
                const k = String(row.locationId ?? row.location_id ?? "");
                return String(row.locationName ?? locationsMap.get(k) ?? k).toLowerCase();
            }
            case "status":
                return (row.isActive ?? row.is_active) === 1 || String(row.status).toLowerCase() === "active" ? 1 : 0;
            default:
                return "";
        }
    }

    function updateSortIndicators() {
        if (!tableHead) return;
        tableHead.querySelectorAll("th[data-sort]").forEach((th) => {
            const key = th.dataset.sort;
            const ind = th.querySelector(".sort-ind");
            if (key === sortKey) {
                th.setAttribute("aria-sort", sortDir === "asc" ? "ascending" : "descending");
                if (ind) ind.textContent = sortDir === "asc" ? "▲" : "▼";
            } else {
                th.removeAttribute("aria-sort");
                if (ind) ind.textContent = "";
            }
        });
    }

    function applySortAndPage() {
        const sorted = [...allFetchedUsers].sort((a, b) => {
            const va = getSortValue(a, sortKey);
            const vb = getSortValue(b, sortKey);
            const cmp = (typeof va === "number" && typeof vb === "number")
                ? va - vb
                : String(va).localeCompare(String(vb));
            return sortDir === "asc" ? cmp : -cmp;
        });

        const effectiveLimit = pageLimit > 0 ? pageLimit : sorted.length;
        const computedTotalPages = (totalServerUsers > 0 && effectiveLimit > 0)
            ? Math.max(1, Math.ceil(totalServerUsers / effectiveLimit))
            : 1;
        const totalPages = hasMoreServerPages ? Math.max(currentPage + 1, computedTotalPages) : computedTotalPages;

        const pageRows = effectiveLimit > 0 ? sorted.slice(0, effectiveLimit) : sorted;
        usersCache = pageRows;

        renderTable(pageRows);
        updateSortIndicators();

        if (pageInfoEl) {
            const totalLabel = totalServerUsers > 0 ? `${totalServerUsers}` : `${sorted.length}`;
            const pageLabel = hasMoreServerPages ? `${currentPage}+` : `${totalPages}`;
            const limitText = pageLimit > 0 ? `server limit ${pageLimit}/page` : "server default";
            pageInfoEl.textContent = `Page ${currentPage} of ${pageLabel} (showing ${pageRows.length} of ${totalLabel}, ${limitText})`;
        }
        if (prevPageBtn) prevPageBtn.disabled = currentPage <= 1;
        if (nextPageBtn) nextPageBtn.disabled = !hasMoreServerPages && currentPage >= computedTotalPages;
    }

    async function fetchUsers(resetPage = true) {
        if (resetPage) currentPage = 1;
        const filtered = hasActiveFilters();

        try {
            const qs = new URLSearchParams();
            if (searchNameEl?.value.trim()) qs.set("username", searchNameEl.value.trim());
            if (searchEmailEl?.value.trim()) qs.set("emailId", searchEmailEl.value.trim());
            if (searchTypeEl?.value) qs.set("userType", searchTypeEl.value);
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);
            qs.set("page", String(currentPage));
            qs.set("sortBy", sortKey);
            qs.set("sortDir", sortDir);

            const res = await fetch(`/api/users?${qs.toString()}`, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }

            const headerMsg = (res.headers.get("X-Info-Message") || res.headers.get("X-Message") || "").trim();
            const data = res.ok ? await parseJsonSafe(res) : {};
            const bodyMsg = (!Array.isArray(data) && typeof data?.message === "string") ? data.message.trim() : "";
            setServerNotice(bodyMsg || headerMsg, filtered);

            const headerLimit = Number(res.headers.get("X-Max-Rows") || res.headers.get("X-Row-Limit") || 0);
            const bodyLimit = !Array.isArray(data) ? Number(data?.limit ?? data?.maxRows ?? data?.size ?? 0) : 0;
            pageLimit = bodyLimit > 0 ? bodyLimit : (headerLimit > 0 ? headerLimit : 0);

            const rawList = Array.isArray(data)
                ? data
                : (Array.isArray(data?.data) ? data.data : (Array.isArray(data?.content) ? data.content : []));

            const headerTotal = Number(res.headers.get("X-Total-Count") || res.headers.get("X-Total-Elements") || 0);
            const bodyTotal = !Array.isArray(data)
                ? Number(data?.totalElements ?? data?.totalCount ?? data?.total ?? 0)
                : 0;

            allFetchedUsers = pageLimit > 0 ? rawList.slice(0, pageLimit) : rawList;

            if (bodyTotal > 0 || headerTotal > 0) {
                totalServerUsers = bodyTotal || headerTotal;
                hasMoreServerPages = pageLimit > 0 ? (currentPage * pageLimit < totalServerUsers) : false;
            } else {
                hasMoreServerPages = pageLimit > 0 && rawList.length >= pageLimit;
                totalServerUsers = (currentPage - 1) * (pageLimit || rawList.length) + rawList.length + (hasMoreServerPages ? 1 : 0);
            }

            applySortAndPage();
        } catch (err) {
            console.error("Failed to fetch users:", err);
            setServerNotice("", true);
            totalServerUsers = 0;
            hasMoreServerPages = false;
            if (tbody) tbody.innerHTML = `<tr><td colspan="7">Failed to load users.</td></tr>`;
        }
    }

    function renderTable(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="7">No users found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, idx) => {
            const id = r.userid ?? r.userId ?? r.id ?? "";
            const username = r.username ?? r.userName ?? "";
            const email = r.emailId ?? r.email_id ?? r.email ?? "";
            const typeKey = String(r.userType ?? r.user_type ?? "");
            const typeLabel = r.userTypeName ?? userTypesMap.get(typeKey) ?? typeKey;
            const locKey = String(r.locationId ?? r.location_id ?? "");
            const locLabel = r.locationName ?? locationsMap.get(locKey) ?? locKey;
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            return `
                <tr>
                    <td>${id}</td>
                    <td>${username}</td>
                    <td>${email}</td>
                    <td>${typeLabel}</td>
                    <td class="usr-loc-col">${locLabel}</td>
                    <td><span class="${active ? "usr-badge-active" : "usr-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>
                        <button type="button" class="usr-btn-sm edit" data-idx="${idx}">Edit</button>
                        <button type="button" class="usr-btn-sm del" data-id="${id}">Delete</button>
                    </td>
                </tr>`;
        }).join("");
    }

    function openEditModal(row) {
        document.getElementById("mUserId").value = row.userid ?? row.userId ?? row.id ?? "";
        document.getElementById("mUsername").value = row.username ?? row.userName ?? "";
        document.getElementById("mEmailId").value = row.emailId ?? row.email_id ?? row.email ?? "";
        document.getElementById("mPassword").value = "";

        const uType = row.userType ?? row.user_type;
        if (uType != null) document.getElementById("mUserType").value = String(uType);

        const locId = row.locationId ?? row.location_id;
        if (locId != null) document.getElementById("mLocationId").value = String(locId);

        const active = (row.isActive ?? row.is_active) === 1 || String(row.status).toLowerCase() === "active";
        document.getElementById("mUserStatus").value = active ? "1" : "0";
        if (modal) modal.style.display = "flex";
    }

    addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const username = nameInput?.value.trim() || "";
        const emailId = emailInput?.value.trim() || "";
        const password = passwordInput?.value || "";
        if (!emailId || !password) {
            showMsg("Email ID and Password are required.", true);
            return;
        }
        const payload = {
            username,
            emailId,
            password,
            userType: Number(typeSelect.value),
            locationId: Number(locationSelect.value),
            isActive: Number(statusSelect.value)
        };
        const res = await fetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
            showMsg(data.message || data.error || "Failed to save user.", true);
            return;
        }
        showMsg(`User saved (${data.username || username || emailId}).`);
        nameInput.value = "";
        emailInput.value = "";
        passwordInput.value = "";
        statusSelect.value = "1";
    });

    editForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("mUserId").value.trim();
        const emailId = document.getElementById("mEmailId").value.trim();
        if (!id || !emailId) return;

        const password = document.getElementById("mPassword").value;
        const payload = {
            userid: Number(id),
            userId: Number(id),
            username: document.getElementById("mUsername").value.trim(),
            emailId,
            userType: Number(document.getElementById("mUserType").value),
            locationId: Number(document.getElementById("mLocationId").value),
            isActive: Number(document.getElementById("mUserStatus").value)
        };
        if (password) payload.password = password;

        let res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        if (res.status === 404 || res.status === 405) {
            res = await fetch("/api/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(payload)
            });
        }
        const data = await parseJsonSafe(res);
        if (!res.ok) {
            showMsg(data.message || data.error || `Update failed (HTTP ${res.status}).`, true);
            return;
        }
        if (modal) modal.style.display = "none";
        showMsg(`User #${id} updated.`);
        await fetchUsers(false);
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".usr-btn-sm.edit");
        if (editBtn) {
            const row = usersCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".usr-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !confirm("Delete this user?")) return;
            const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
                method: "DELETE",
                credentials: "same-origin"
            });
            if (res.ok) await fetchUsers(false);
        }
    });

    tableHead?.addEventListener("click", (e) => {
        const th = e.target.closest("th[data-sort]");
        if (!th) return;
        const key = th.dataset.sort;
        if (sortKey === key) {
            sortDir = sortDir === "asc" ? "desc" : "asc";
        } else {
            sortKey = key;
            sortDir = key === "id" ? "desc" : "asc";
        }
        fetchUsers(true);
    });

    prevPageBtn?.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage -= 1;
            fetchUsers(false);
        }
    });

    nextPageBtn?.addEventListener("click", () => {
        if (!nextPageBtn.disabled) {
            currentPage += 1;
            fetchUsers(false);
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (emailInput) emailInput.value = "";
        if (passwordInput) passwordInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", () => fetchUsers(true));
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchEmailEl) searchEmailEl.value = "";
        if (searchTypeEl) searchTypeEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchUsers(true);
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    loadLookups();
    const params = new URLSearchParams(location.search);
    if (params.get("mode") === "update" || params.get("userid")) {
        setMode("update");
    } else {
        setMode("add");
    }
})();
