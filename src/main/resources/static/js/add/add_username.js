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
    const tableEl = document.getElementById("usrUpdateTable");
    const tbody = document.getElementById("usrUpdateTableBody");
    const pagerEl = document.getElementById("usrBatchPager");

    const modal = document.getElementById("usrEditModal");
    const editForm = document.getElementById("usrEditForm");
    const closeModalBtn = document.getElementById("usrCloseModalBtn");
    const cancelModalBtn = document.getElementById("mUserCancelBtn");

    const common = window.CmartCommon || window;
    const escapeHtml = common.escapeHtml;
    const attachTableSortAndPagination = common.attachTableSortAndPagination;
    const handlePayloadNotice = common.handlePayloadNotice;
    const fetchJsonSafe = common.fetchJsonSafe;
    const notifyAlert = common.notifyAlert || ((msg) => window.alert(msg));
    const showWaitingCircle = common.showWaitingCircle || (() => {});
    const hideWaitingCircle = common.hideWaitingCircle || (() => {});

    let usersCache = [];
    let usrTableCtrl = null;
    let userTypesMap = new Map();
    let locationsMap = new Map();

    function showMsg(text, isError = false) {
        if (!msgEl) return;
        msgEl.style.display = "block";
        msgEl.classList.toggle("err", !!isError);
        msgEl.textContent = text;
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
            fetchUsers({ showNotice: true });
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
                return `<option value="${escapeHtml(id)}">${escapeHtml(label)}</option>`;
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
                return `<option value="${escapeHtml(id)}">${escapeHtml(label)}</option>`;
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
                fetchJsonSafe("/api/usertypes"),
                fetchJsonSafe("/api/locations")
            ]);
            if (typesRes.res.ok) {
                const tData = typesRes.data;
                types = Array.isArray(tData) ? tData : (Array.isArray(tData?.data) ? tData.data : []);
            }
            if (locsRes.res.ok) {
                const lData = locsRes.data;
                locations = Array.isArray(lData) ? lData : (Array.isArray(lData?.data) ? lData.data : []);
            }
        } catch (_) {
        }
        populateSelects(types, locations);
    }

    function normalizeUserRow(r) {
        const activeVal = r?.isActive ?? r?.is_active;
        const active = activeVal === 1 || String(r?.status ?? "").toLowerCase() === "active";
        const typeKey = String(r?.userType ?? r?.user_type ?? "");
        const locKey = String(r?.locationId ?? r?.location_id ?? "");
        return {
            raw: r,
            userid: Number(r?.userid ?? r?.userId ?? r?.id ?? 0),
            username: String(r?.username ?? r?.userName ?? ""),
            emailId: String(r?.emailId ?? r?.email_id ?? r?.email ?? ""),
            userTypeLabel: String(r?.userTypeName ?? userTypesMap.get(typeKey) ?? typeKey),
            locationLabel: String(r?.locationLabel ?? r?.locationName ?? locationsMap.get(locKey) ?? locKey),
            isActive: active ? 1 : 0,
            status: active ? "Active" : "Inactive"
        };
    }

    function renderUserRow(r, idx) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(r.userid)}</td>
            <td>${escapeHtml(r.username)}</td>
            <td>${escapeHtml(r.emailId)}</td>
            <td>${escapeHtml(r.userTypeLabel)}</td>
            <td class="usr-loc-col">${escapeHtml(r.locationLabel)}</td>
            <td><span class="${r.isActive === 1 ? "usr-badge-active" : "usr-badge-inactive"}">${escapeHtml(r.status)}</span></td>
            <td>
                <button type="button" class="usr-btn-sm edit" data-user-id="${escapeHtml(r.userid)}" data-idx="${idx}">Edit</button>
                <button type="button" class="usr-btn-sm del" data-id="${escapeHtml(r.userid)}">Delete</button>
            </td>
        `;
        return tr;
    }

    function renderTable(rows) {
        if (!tableEl || !tbody) return;
        const normalized = Array.isArray(rows) ? rows.map(normalizeUserRow) : [];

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
                    emptyHtml: `<tr><td colspan="7">No users found.</td></tr>`,
                    renderRow: renderUserRow
                });
            } else {
                usrTableCtrl.setRows(normalized);
            }
            return;
        }

        if (!normalized.length) {
            tbody.innerHTML = `<tr><td colspan="7">No users found.</td></tr>`;
            return;
        }
        tbody.innerHTML = normalized.map((r, idx) => renderUserRow(r, idx).outerHTML).join("");
    }

    async function fetchUsers({ showNotice = true } = {}) {
        showWaitingCircle("Loading users...");
        try {
            const qs = new URLSearchParams();
            if (searchNameEl?.value.trim()) qs.set("username", searchNameEl.value.trim());
            if (searchEmailEl?.value.trim()) qs.set("emailId", searchEmailEl.value.trim());
            if (searchTypeEl?.value) qs.set("userType", searchTypeEl.value);
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

            const url = qs.toString() ? `/api/users?${qs.toString()}` : "/api/users";
            const { res, data } = await fetchJsonSafe(url);
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            hideWaitingCircle();

            if (showNotice && typeof handlePayloadNotice === "function") {
                await handlePayloadNotice(data, "Result Limit Notice");
            }

            usersCache = res.ok
                ? (Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : (Array.isArray(data?.content) ? data.content : [])))
                : [];
            renderTable(usersCache);
        } catch (err) {
            hideWaitingCircle();
            console.error("Failed to fetch users:", err);
            if (pagerEl) {
                pagerEl.innerHTML = "";
                pagerEl.style.display = "none";
            }
            if (tbody) tbody.innerHTML = `<tr><td colspan="7">Failed to load users.</td></tr>`;
        } finally {
            hideWaitingCircle();
        }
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
        const { res, data } = await fetchJsonSafe("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            showMsg(data?.message || data?.error || "Failed to save user.", true);
            return;
        }
        showMsg(`User saved (${data?.username || username || emailId}).`);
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

        let { res, data } = await fetchJsonSafe(`/api/users/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.status === 404 || res.status === 405) {
            ({ res, data } = await fetchJsonSafe("/api/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            }));
        }
        if (!res.ok) {
            await notifyAlert(data?.message || data?.error || `Update failed (HTTP ${res.status}).`, "error", "Update Failed");
            return;
        }
        if (modal) modal.style.display = "none";
        showMsg(`User #${id} updated.`);
        await fetchUsers({ showNotice: false });
    });

    tbody?.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".usr-btn-sm.edit");
        if (editBtn) {
            const usrId = String(editBtn.dataset.userId || "").trim();
            const row = usersCache.find((r) => String(r?.userid ?? r?.userId ?? r?.id ?? "").trim() === usrId)
                || usersCache[Number(editBtn.dataset.idx)];
            if (row) openEditModal(row);
            return;
        }
        const delBtn = e.target.closest(".usr-btn-sm.del");
        if (delBtn) {
            const id = delBtn.dataset.id;
            if (!id || !window.confirm("Delete this user?")) return;
            const { res, data } = await fetchJsonSafe(`/api/users/${encodeURIComponent(id)}`, {
                method: "DELETE"
            });
            if (res.ok) {
                await fetchUsers({ showNotice: false });
            } else {
                await notifyAlert(data?.message || "Failed to delete user.", "error", "Delete Failed");
            }
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (emailInput) emailInput.value = "";
        if (passwordInput) passwordInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", () => fetchUsers({ showNotice: true }));
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchEmailEl) searchEmailEl.value = "";
        if (searchTypeEl) searchTypeEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchUsers({ showNotice: true });
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        window.location.href = "/";
    });

    loadLookups();
    const params = new URLSearchParams(location.search);
    if (params.get("mode") === "update" || params.get("userid")) {
        setMode("update");
    } else {
        setMode("add");
    }
})();
