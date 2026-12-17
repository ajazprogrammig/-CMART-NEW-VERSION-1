window.A_Location = {
    mount(vp) {
        vp.innerHTML = `
            <div class="cmart-panel">
                <h2>Add Location</h2>
                <form id="f" class="cmart-form-row">
                    <input id="city" type="text" placeholder="City" required>
                    <input id="state" type="text" placeholder="State">
                    <button type="submit" class="btn-blue">Save</button>
                </form>
                <div id="ioBox"></div>
            </div>
        `;
        const box = window.CmartReqRes.createBox(vp.querySelector("#ioBox"));
        vp.querySelector("#f").addEventListener("submit", async (e) => {
            e.preventDefault();
            await window.CmartReqRes.send(box, "/api/locations", "POST", {
                city: vp.querySelector("#city").value.trim(),
                state: vp.querySelector("#state").value.trim()
            });
        });
    }
};