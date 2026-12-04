const registerForm = document.getElementById("register-form");
console.log("auth.js підключено");
console.log("Форма реєстрації:", registerForm);

if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const username = document.getElementById("username").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const passwordConfirm = document.getElementById("password-confirm").value;

        if (password !== passwordConfirm) {
            alert("Паролі не збігаються.");
            return;
        }

        try {
            const data = await apiRequest("/api/users/register/", {
                method: "POST",
                body: JSON.stringify({
                    username,
                    email,
                    password
                })
            });

            alert("Реєстрація успішна! Тепер увійди до свого акаунта.");
            window.location.href = "login.html";

        } catch (error) {
            alert(error.message);
        }
    });
}

const loginForm = document.getElementById("login-form");

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const username = document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;

        try {
            const data = await apiRequest("/api/token/", {
                method: "POST",
                body: JSON.stringify({
                    username,
                    password
                })
            });

            sessionStorage.setItem("accessToken", data.access);
            sessionStorage.setItem("refreshToken", data.refresh);

            alert("Вхід успішний!");
            window.location.href = "profile.html";

        } catch (error) {
            alert(error.message);
        }
    });
}