document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("loginForm");
    const emailInput = document.getElementById("emailId");
    const passwordInput = document.getElementById("password");
    const errorBox = document.getElementById("loginError");
    const loginBtn = document.getElementById("loginBtn");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        errorBox.style.display = "none";
        errorBox.textContent = "";

        const payload = {
            emailId: emailInput.value.trim(),
            password: passwordInput.value
        };

        loginBtn.disabled = true;
        loginBtn.textContent = "Logging in...";

        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                errorBox.textContent = data.message || "Invalid credentials";
                errorBox.style.display = "block";
                return;
            }

            // Login API success hone ke baad:
            window.location.href = "/welcome.html";
        } catch (err) {
            errorBox.textContent = "Unable to connect to server.";
            errorBox.style.display = "block";
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = "Login";
        }
    });
});