window.R_Stock = {
    async mount(vp) {
        vp.innerHTML = `<div class="cmart-panel"><h2>Stock Report</h2><pre id="dataOut" class="cmart-json-box"></pre><div id="ioBox"></div></div>`;
        const box = window.CmartReqRes.createBox(vp.querySelector("#ioBox"));
        const res = await window.CmartReqRes.send(box, "/api/stock", "GET");
        vp.querySelector("#dataOut").textContent = JSON.stringify(res.response, null, 2);
    }
};