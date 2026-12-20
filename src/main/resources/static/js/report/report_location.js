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
    const tbody = document.getElementById("locReportTableBody");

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
            const data = res.ok ? await res.json().catch(() => []) : [];
            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            renderRows(rows);
        } catch (err) {
            console.error("Location report load failed:", err);
            if (tbody) tbody.innerHTML = `<tr><td colspan="11">Failed to load locations.</td></tr>`;
        }
    }

    function renderRows(rows) {
        if (!tbody) return;
        if (!rows.length) {
            tbody.innerHTML = `<tr><td colspan="11">No location records found.</td></tr>`;
            return;
        }
        tbody.innerHTML = rows.map((r, i) => {
            const id = r.locationId ?? r.location_id ?? "";
            const country = r.country ?? "";
            const state = r.state ?? "";
            const district = r.district ?? "";
            const city = r.city ?? "";
            const pincode = r.pincode ?? "";
            const area = r.localArea ?? r.local_area ?? "";
            const active = (r.isActive ?? r.is_active) === 1 || String(r.status).toLowerCase() === "active";
            const createdBy = r.createdByName ?? r.createdBy ?? "";
            const createdAt = r.createdAt ?? r.created_at ?? "";
            return `
                <tr>
                    <td class="num-col">${i + 1}</td>
                    <td>${id}</td>
                    <td>${country}</td>
                    <td>${state}</td>
                    <td>${district}</td>
                    <td>${city}</td>
                    <td>${pincode}</td>
                    <td>${area}</td>
                    <td><span class="${active ? "loc-badge-active" : "loc-badge-inactive"}">${active ? "Active" : "Inactive"}</span></td>
                    <td>${createdBy}</td>
                    <td>${createdAt}</td>
                </tr>`;
        }).join("");
    }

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

    document.getElementById("locRepLogoutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        location.href = "/";
    });

    // API on load
    loadReport();
})();
