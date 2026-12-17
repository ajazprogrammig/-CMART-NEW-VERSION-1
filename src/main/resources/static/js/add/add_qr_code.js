window.A_QrCode = {
    mount(vp) {
        vp.innerHTML = `
            <div class="cmart-panel">
                <h2>Add QR Code / Batch</h2>
                <form id="f" class="cmart-form-row">
                    <input id="pName" type="text" placeholder="Product Name" required>
                    <input id="qty" type="number" value="1" min="1" required>
                    <input id="purch" type="number" step="0.01" placeholder="Purchase Amt" required>
                    <input id="mrp" type="number" step="0.01" placeholder="MRP" required>
                    <input id="sale" type="number" step="0.01" placeholder="Sale Amt" required>
                    <button type="submit" class="btn-blue">Save</button>
                </form>
                <div id="ioBox"></div>
            </div>
        `;
        const box = window.CmartReqRes.createBox(vp.querySelector("#ioBox"));
        vp.querySelector("#f").addEventListener("submit", async (e) => {
            e.preventDefault();
            await window.CmartReqRes.send(box, "/api/inventory-products/batch", "POST", {
                productName: vp.querySelector("#pName").value.trim(),
                numberOfProduct: Number(vp.querySelector("#qty").value),
                purchaseAmount: Number(vp.querySelector("#purch").value),
                mrp: Number(vp.querySelector("#mrp").value),
                saleAmount: Number(vp.querySelector("#sale").value)
            });
        });
    }
};