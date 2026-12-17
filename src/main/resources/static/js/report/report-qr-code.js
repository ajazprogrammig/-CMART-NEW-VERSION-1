window.R_QrCode = {
    async mount(vp) {
        vp.innerHTML = `<div class="cmart-panel"><h2>QR Code Report</h2><pre id="dataOut" class="cmart-json-box"></pre><div id="ioBox"></div></div>`;
        const box = window.CmartReqRes.createBox(vp.querySelector("#ioBox"));
        const res = await window.CmartReqRes.send(box, "/api/inventory-products", "GET");
        vp.querySelector("#dataOut").textContent = JSON.stringify(res.response, null, 2);
    }
};