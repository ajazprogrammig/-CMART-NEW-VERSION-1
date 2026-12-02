window.CmartEntityAddModule = (() => {
    const ADD_SPECS = {
        Location: {
            title: "Add Location",
            api: "/api/locations",
            fields: [
                { id: "country", label: "Country *", type: "text", val: "India", req: true },
                { id: "state", label: "State", type: "text", val: "", req: false },
                { id: "district", label: "District", type: "text", val: "", req: false },
                { id: "city", label: "City", type: "text", val: "", req: false },
                { id: "pincode", label: "Pincode", type: "text", val: "", req: false },
                { id: "localArea", label: "Local Area", type: "text", val: "", req: false }
            ],
            payload: "(v) => ({ country: v.country || 'India', state: v.state || null, district: v.district || null, city: v.city || null, pincode: v.pincode || null, localArea: v.localArea || null })"
        },
        Category: {
            title: "Add Category",
            api: "/api/categories",
            fields: [{ id: "categoryName", label: "Category Name *", type: "text", val: "", req: true }],
            payload: "(v) => ({ categoryName: v.categoryName })"
        },
        Brand: {
            title: "Add Brand",
            api: "/api/brands",
            fields: [{ id: "brandName", label: "Brand Name *", type: "text", val: "", req: true }],
            payload: "(v) => ({ brandName: v.brandName })"
        }
    };

    function hasPage(key) {
        return Boolean(ADD_SPECS[key]);
    }

    function mount(viewPort, key) {
        const spec = ADD_SPECS[key];
        if (!spec) return;

        const css = `
.dyn-card { background:#ffffff; border-radius:12px; padding:24px; box-shadow:0 4px 18px rgba(0,0,0,0.06); }
.dyn-card h2 { font-size:22px; margin-bottom:16px; color:#111827; }
.dyn-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:14px; margin-bottom:16px; }
.dyn-field { display:flex; flex-direction:column; gap:6px; }
.dyn-field label { font-size:13px; font-weight:600; color:#374151; }
.dyn-field input { padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:14px; background:#ffffff; color:#111827; }
.dyn-field input:focus { outline:none; border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,0.12); }
.dyn-btn { background:#2563eb; color:#ffffff; border:none; padding:10px 18px; border-radius:8px; font-size:14px; font-weight:600; cursor:pointer; }
.dyn-btn:hover { background:#1d4ed8; }
.dyn-msg { margin-top:14px; padding:10px 14px; border-radius:8px; font-size:13px; background:#ecfdf5; color:#065f46; word-break:break-word; }
.dyn-msg.err { background:#fee2e2; color:#991b1b; }
`;

        const inputs = spec.fields
            .map((f) => `<div class="dyn-field"><label for="s_${f.id}">${f.label}</label><input id="s_${f.id}" type="${f.type}" value="${f.val}" ${f.req ? "required" : ""}></div>`)
            .join("");
        const collect = spec.fields
            .map((f) => `v.${f.id} = document.getElementById("s_${f.id}").value.trim();`)
            .join("\n");

        const html = `
<div class="dyn-card">
    <h2>${spec.title}</h2>
    <form id="sFrm">
        <div class="dyn-grid">${inputs}</div>
        <button type="submit" class="dyn-btn">Save</button>
    </form>
    <div id="sMsg" class="dyn-msg" style="display:none;"></div>
</div>`;

        const js = `
(() => {
    const f = document.getElementById("sFrm");
    const m = document.getElementById("sMsg");
    if (!f || !m) return;
    const pFn = ${spec.payload};
    f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const v = {};
        ${collect}
        try {
            const r = await window.CmartApi.requestJson("${spec.api}", {
                method: "POST",
                body: JSON.stringify(pFn(v))
            });
            m.style.display = "block";
            if (!r.ok) {
                m.className = "dyn-msg err";
                m.textContent = "Failed (" + r.status + "): " + (await r.text());
                return;
            }
            const s = await r.json();
            const c = s.categoryCode || s.brandCode || s.stateCode || s.districtCode || "";
            m.className = "dyn-msg";
            m.textContent = "Saved successfully" + (c ? " (" + c + ")" : "") + ".";
            f.reset();
        } catch (err) {
            m.style.display = "block";
            m.className = "dyn-msg err";
            m.textContent = "Network error: " + err.message;
        }
    });
})();`;

        window.CmartApi.applyStyles("cmart-entity-add-style", css);
        window.CmartApi.mountHtmlAndScript(viewPort, html, js);
    }

    return { hasPage, mount };
})();