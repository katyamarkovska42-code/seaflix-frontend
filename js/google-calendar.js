document.addEventListener("DOMContentLoaded", () => {
    const connectButton = document.getElementById(
        "connect-calendar-button"
    );

    const message = document.getElementById("calendar-message");

    const token = sessionStorage.getItem("accessToken");

    if (!token) {
        window.location.href = "login.html";
        return;
    }

    connectButton.addEventListener("click", async () => {
        connectButton.disabled = true;
        message.textContent = "Підготовка підключення...";

        try {
            const data = await apiRequest(
                "/api/google-calendar/connect/"
            );

            if (!data.authorization_url) {
                throw new Error(
                    "Не вдалося отримати посилання для авторизації."
                );
            }

            message.textContent = "Перенаправлення до Google...";

            window.location.href = data.authorization_url;

        } catch (error) {
            message.textContent =
                "Помилка підключення: " + error.message;

            connectButton.disabled = false;
        }
    });
});
