document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("barcodeAddForm");
    const msg = document.getElementById("barcodeMsg");
    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
            window.location.href = "/";
        });
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            productName: document.getElementById("productName").value.trim(),
            mrp: Number(document.getElementById("mrp").value || 0),
            salePrice: Number(document.getElementById("salePrice").value || 0),
            stockQty: Number(document.getElementById("stockQty").value || 0)
        };
        try {
            const res = await fetch("/api/products", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(payload)
            });
            msg.style.display = "block";
            if (!res.ok) {
                msg.className = "cmart-msg error";
                msg.textContent = "Save failed: " + (await res.text());
                return;
            }
            msg.className = "cmart-msg";
            msg.textContent = "QR code/Product saved successfully.";
            form.reset();
        } catch (err) {
            msg.style.display = "block";
            msg.className = "cmart-msg error";
            msg.textContent = "Server error.";
        }
    });
});