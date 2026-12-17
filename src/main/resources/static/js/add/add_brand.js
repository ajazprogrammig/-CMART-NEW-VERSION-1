window.A_Brand = {
    mount(vp) {
        vp.innerHTML = `
            <div class="cmart-panel">
                <h2>Add Brand</h2>
                <form id="f" class="cmart-form-row">
                    <input id="brandName" type="text" placeholder="Brand Name" required>
                    <button type="submit" class="btn-blue">Save</button>
                </form>
                <div id="ioBox"></div>
            </div>
        `;
        const box = window.CmartReqRes.createBox(vp.querySelector("#ioBox"));
        vp.querySelector("#f").addEventListener("submit", async (e) => {
            e.preventDefault();
            await window.CmartReqRes.send(box, "/api/brands", "POST", {
                brandName: vp.querySelector("#brandName").value.trim()
            });
        });
    }
};