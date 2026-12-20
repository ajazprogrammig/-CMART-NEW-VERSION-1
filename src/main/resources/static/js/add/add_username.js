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
    const searchStatusEl = document.getElementById("usrSearchStatus");
    const reloadBtn = document.getElementById("usrReloadBtn");
    const resetFilterBtn = document.getElementById("usrResetFilterBtn");
    const tbody = document.getElementById("usrUpdateTableBody");

    const modal = document.getElementById("usrEditModal");
    const editForm = document.getElementById("usrEditForm");
    const closeModalBtn = document.getElementById("usrCloseModalBtn");
    const cancelModalBtn = document.getElementById("mUserCancelBtn");

    let usersCache = [];
    let userTypesCache = [];
    let locationsCache = [];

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
            fetchUsers();
        }
    }

    function populateSelects() {
        const typeHtml = userTypesCache.length
            ? userTypesCache.map((t) => `<option value="${t.id}">${t.userType}</option>`).join("")
            : `<option value="1">Admin</option><option value="2">mpos</option><option value="3">Super Admin</option>`;

        const locHtml = locationsCache.length
            ? locationsCache.map((l) => {
                const id = l.locationId ?? l.location_id ?? "";
                const label = [l.localArea, l.city, l.state, l.pincode].filter(Boolean).join(", ") || `Location #${id}`;
                return `<option value="${id}">${label}</option>`;
            }).join("")
            : `<option value="1">Location #1</option>`;

        if (typeSelect) typeSelect.innerHTML = typeHtml;
        if (locationSelect) locationSelect.innerHTML = locHtml;
        document.getElementById("mUserType").innerHTML = typeHtml;
        document.getElementById("mLocation").innerHTML = locHtml;
    }

    async function loadLookups() {
        try {
            const [typesRes, locsRes] = await Promise.all([
                fetch("/api/usertypes", { credentials: "same-origin" }),
                fetch("/api/locations", { credentials: "same-origin" })
            ]);
            if (typesRes.ok) {
                const tData = await typesRes.json().catch(() => []);
                userTypesCache = Array.isArray(tData) ? tData : [];
            }
            if (locsRes.ok) {
                const lData = await locsRes.json().catch(() => []);
                locationsCache = Array.isArray(lData) ? lData : [];
            }
        } catch (_) {
        }
        populateSelects();
    }

    async function fetchUsers() {
        try {
            const qs = new URLSearchParams();
            if (searchNameEl?.value.trim()) qs.set("username", searchNameEl.value.trim());
            if (searchEmailEl?.value.trim()) qs.set("email", searchEmailEl.value.trim());
            if (searchStatusEl?.value) qs.set("status", searchStatusEl.value);

            const url = qs.toString() ? `/api/users?${qs.toString()}` : "/api/users";
            const res = await fetch(url, { credentials: "same-origin" });
            if (res.status === 401 || res.redirected) {
                window.location.href = "/";
                return;
            }
            const data = res.ok ? await res.json().catch(() => []) : [];
            usersCache = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderTable(usersCache);
        } catch (err) {
            console.error("Failed to fetch users:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="8">Failed to load users.</td></tr>`;
        }
    }

    function renderTable(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="8">No users found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, idx) => {
            const id = r.userid ?? r.userId ?? "";
            const username = r.username ?? "";
            const email = r.emailId ?? r.email_id ?? "";
            const userTypeName = r.userTypeName ?? r.userType ?? "";
            const locationLabel = r.locationLabel ?? r.locationId ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            const createdAt = r.createdAt ?? r.created_at ?? "";
            return `
                <tr>
                    <td>${id}</td>
                    <td>${username}</td>
                    <td>${email}</td>
                    <td>${userTypeName}</td>
                    <td>${locationLabel}</td>
                    <td><span class="${active ? "usr-badge-active" : "usr-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>${createdAt}</td>
                    <td>
                        <button type="button" class="usr-btn-sm edit" data-idx="${idx}">Edit</button>
                        <button type="button" class="usr-btn-sm del" data-id="${id}">Delete</button>
                    </td>
                </tr>`;
        }).join("");
    }

    function openEditModal(row) {
        document.getElementById("mUserId").value = row.userid ?? row.userId ?? "";
        document.getElementById("mUsername").value = row.username ?? "";
        document.getElementById("mEmailId").value = row.emailId ?? row.email_id ?? "";
        document.getElementById("mPassword").value = "";
        document.getElementById("mUserType").value = String(row.userTypeId ?? row.userType ?? 1);
        document.getElementById("mLocation").value = String(row.locationId ?? row.location_id ?? 1);
        const active = (row.isActive ?? row.is_active) === 1 || String(row.status).toLowerCase() === "active";
        document.getElementById("mUserStatus").value = active ? "1" : "0";
        if (modal) modal.style.display = "flex";
    }

    addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const username = nameInput?.value.trim() || "";
        const emailId = emailInput?.value.trim() || "";
        const password = passwordInput?.value || "";
        if (!username || !emailId || !password) {
            showMsg("Username, Email ID, and Password are required.", true);
            return;
        }
        const payload = {
            username,
            emailId,
            password,
            userTypeId: Number(typeSelect?.value ?? 1),
            locationId: Number(locationSelect?.value ?? 1),
            isActive: Number(statusSelect?.value ?? 1)
        };
        const res = await fetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showMsg(data.message || "Failed to save user.", true);
            return;
        }
        showMsg(`User saved (${data.username || ""}).`);
        nameInput.value = "";
        emailInput.value = "";
        passwordInput.value = "";
        statusSelect.value = "1";
    });

    editForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("mUserId").value;
        const username = document.getElementById("mUsername").value.trim();
        const emailId = document.getElementById("mEmailId").value.trim();
        if (!id || !username || !emailId) return;

        const payload = {
            username,
            emailId,
            password: document.getElementById("mPassword").value || "",
            userTypeId: Number(document.getElementById("mUserType").value),
            locationId: Number(document.getElementById("mLocation").value),
            isActive: Number(document.getElementById("mUserStatus").value)
        };

        const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            if (modal) modal.style.display = "none";
            await fetchUsers();
        }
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
            if (res.ok) await fetchUsers();
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (emailInput) emailInput.value = "";
        if (passwordInput) passwordInput.value = "";
        if (statusSelect) statusSelect.value = "1";
        if (msgEl) msgEl.style.display = "none";
    });

    reloadBtn?.addEventListener("click", fetchUsers);
    resetFilterBtn?.addEventListener("click", () => {
        if (searchNameEl) searchNameEl.value = "";
        if (searchEmailEl) searchEmailEl.value = "";
        if (searchStatusEl) searchStatusEl.value = "";
        fetchUsers();
    });

    closeModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });
    cancelModalBtn?.addEventListener("click", () => { if (modal) modal.style.display = "none"; });

    modeAddBtn?.addEventListener("click", () => setMode("add"));
    modeUpdateBtn?.addEventListener("click", () => setMode("update"));

    document.getElementById("usrLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadLookups();
    fetchUsers();
})();
