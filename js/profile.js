document.addEventListener("DOMContentLoaded", async () => {
    const token = sessionStorage.getItem("accessToken");

    if (!token) {
        window.location.href = "login.html";
        return;
    }

    const usernameElement = document.getElementById("profile-username");
    const emailInput = document.getElementById("profile-email-input");
    const firstNameInput = document.getElementById("profile-first-name-input");
    const lastNameInput = document.getElementById("profile-last-name-input");
    const profileForm = document.getElementById("profile-form");
    const logoutButton = document.getElementById("logout-button");
    const messageElement = document.getElementById("profile-message");
    const saveButton = profileForm.querySelector('button[type="submit"]');

    function showMessage(message, type = "success") {
        messageElement.textContent = message;
        messageElement.className = `profile-message ${type}`;
    }

    function fillProfile(user) {
        usernameElement.textContent = user.username;
        emailInput.value = user.email || "";
        firstNameInput.value = user.first_name || "";
        lastNameInput.value = user.last_name || "";
    }

    // Завантаження профілю
    try {
        const user = await apiRequest("/api/users/me/");
        fillProfile(user);
    } catch (error) {
        showMessage("Не вдалося завантажити профіль: " + error.message, "error");
        return;
    }

    // Оновлення профілю
    profileForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const updatedData = {
            email: emailInput.value.trim(),
            first_name: firstNameInput.value.trim(),
            last_name: lastNameInput.value.trim()
        };

        saveButton.disabled = true;
        saveButton.textContent = "Збереження...";
        showMessage("");

        try {
            const user = await apiRequest("/api/users/me/", {
                method: "PATCH",
                body: JSON.stringify(updatedData)
            });

            fillProfile(user);
            showMessage("Зміни успішно збережено!");
        } catch (error) {
            showMessage("Не вдалося оновити профіль: " + error.message, "error");
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Зберегти зміни";
        }
    });

    // Вихід
    logoutButton.addEventListener("click", () => {
        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("refreshToken");
        window.location.href = "login.html";
    });
});
