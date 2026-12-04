document.addEventListener("DOMContentLoaded", () => {
    const details = document.getElementById("screening-details");
    const info = document.getElementById("registration-info");
    const registerButton = document.getElementById("register-button");
    const cancelButton = document.getElementById("cancel-button");
    const loginLink = document.getElementById("login-link");
    const message = document.getElementById("registration-message");
    const participantsList = document.getElementById("participants-list");
    const logoutButton = document.getElementById("logout-button");

    const STATUS_LABELS = {
        scheduled: "Заплановано",
        cancelled: "Скасовано",
        completed: "Завершено"
    };

    const screeningId = new URLSearchParams(window.location.search).get("id");
    const isLoggedIn = Boolean(sessionStorage.getItem("accessToken"));

    if (!isLoggedIn) {
        logoutButton.hidden = true;
    }

    logoutButton.addEventListener("click", () => {
        logout();
    });

    // Захищаємо текст, який вставляємо в HTML.
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, (char) => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[char];
        });
    }

    // Дозволяємо для постерів лише HTTP(S)-адреси.
    function safeImageURL(value) {
        try {
            const url = new URL(value);

            if (url.protocol === "http:" || url.protocol === "https:") {
                return escapeHTML(url.href);
            }
        } catch (error) {
            return "";
        }

        return "";
    }

    // Дата і час за київським часом.
    function formatDateTime(value) {
        return new Date(value).toLocaleString("uk-UA", {
            timeZone: "Europe/Kyiv",
            day: "numeric",
            month: "long",
            year: "numeric",
            weekday: "long",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function formatTime(value) {
        return new Date(value).toLocaleTimeString("uk-UA", {
            timeZone: "Europe/Kyiv",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function showMessage(text) {
        message.textContent = text;
    }

    function renderDetails(screening) {
        const film = screening.film_details || {};
        const auditorium = screening.auditorium_details || {};
        const poster = safeImageURL(film.poster_url);

        document.title = `${film.title || "Показ"} — Seatflix`;

        details.innerHTML = `
            ${poster
                ? `<img src="${poster}" alt="${escapeHTML(film.title)}" class="screening-poster">`
                : '<div class="screening-no-poster screening-poster">SEATFLIX</div>'}

            <div class="screening-text">
                <span class="screening-status screening-status-${escapeHTML(screening.status)}">
                    ${escapeHTML(STATUS_LABELS[screening.status] || screening.status)}
                </span>

                <h1>${escapeHTML(film.title)}</h1>

                <p class="film-card-meta">
                    ${escapeHTML(film.release_year)}
                    ${film.country ? `· ${escapeHTML(film.country)}` : ""}
                    · ${escapeHTML(film.duration_minutes)} хв
                </p>

                <dl class="screening-facts">
                    <dt>Коли</dt>
                    <dd>${escapeHTML(formatDateTime(screening.starts_at))} - ${escapeHTML(formatTime(screening.ends_at))}</dd>

                    <dt>Де</dt>
                    <dd>${escapeHTML(auditorium.name)}, ${escapeHTML(auditorium.building)}</dd>

                    <dt>Місця</dt>
                    <dd>Вільно ${escapeHTML(screening.available_seats)} з ${escapeHTML(auditorium.capacity)}</dd>
                </dl>

                ${film.description
                    ? `<p class="screening-description">${escapeHTML(film.description)}</p>`
                    : ""}

                ${screening.description
                    ? `<p class="screening-description">${escapeHTML(screening.description)}</p>`
                    : ""}
            </div>
        `;
    }

    // Шукаємо реєстрацію поточного користувача на цей показ.
    async function findMyRegistration() {
        let endpoint = "/api/my-registrations/";

        while (endpoint) {
            const data = await apiRequest(endpoint);
            const registrations = Array.isArray(data) ? data : (data.results || []);

            const found = registrations.find(
                (registration) => String(registration.screening) === String(screeningId)
            );

            if (found) {
                return found;
            }

            endpoint = data.next ? data.next.replace(API_URL, "") : null;
        }

        return null;
    }

    function renderRegistration(screening, registration) {
        registerButton.hidden = true;
        cancelButton.hidden = true;
        loginLink.hidden = true;

        if (screening.status !== "scheduled") {
            info.textContent = "Реєстрація на цей показ закрита.";
            return;
        }

        if (!isLoggedIn) {
            info.textContent = "Щоб зареєструватися, потрібно увійти.";
            loginLink.hidden = false;
            return;
        }

        if (!registration) {
            info.textContent = screening.available_seats > 0
                ? "Реєстрації на цей показ у тебе ще немає."
                : "Вільних місць немає. Можна стати в чергу - якщо хтось скасує реєстрацію, місце перейде тобі.";

            registerButton.textContent = screening.available_seats > 0
                ? "Зареєструватися"
                : "Стати в чергу";
            registerButton.hidden = false;
            return;
        }

        info.textContent = registration.status === "waitlisted"
            ? "Ти в черзі. Якщо звільниться місце, ми надішлемо лист."
            : "Реєстрацію підтверджено. Чекаємо на показі!";

        cancelButton.hidden = false;
    }

    async function loadParticipants() {
        if (!isLoggedIn) {
            return;
        }

        try {
            const participants = await apiRequest(
                `/api/screenings/${encodeURIComponent(screeningId)}/participants/`
            );

            if (participants.length === 0) {
                participantsList.innerHTML =
                    '<li class="empty-films">Поки ніхто не зареєструвався.</li>';
                return;
            }

            participantsList.innerHTML = participants.map((participant) => `
                <li>${escapeHTML(participant.username)}</li>
            `).join("");

        } catch (error) {
            participantsList.innerHTML =
                `<li class="empty-films">${escapeHTML(error.message)}</li>`;
        }
    }

    async function loadPage() {
        if (!screeningId) {
            details.innerHTML = '<p class="empty-films">Показ не вибрано.</p>';
            return;
        }

        try {
            const screening = await apiRequest(
                `/api/screenings/${encodeURIComponent(screeningId)}/`
            );

            renderDetails(screening);

            const registration = isLoggedIn ? await findMyRegistration() : null;
            renderRegistration(screening, registration);

            await loadParticipants();

        } catch (error) {
            details.innerHTML = `<p class="empty-films">${escapeHTML(error.message)}</p>`;
        }
    }

    registerButton.addEventListener("click", async () => {
        registerButton.disabled = true;
        showMessage("");

        try {
            const registration = await apiRequest(
                `/api/screenings/${encodeURIComponent(screeningId)}/registration/`,
                { method: "POST" }
            );

            showMessage(registration.status === "waitlisted"
                ? "Ти в черзі на цей показ."
                : "Реєстрація успішна! Лист з підтвердженням уже на пошті.");

            await loadPage();

        } catch (error) {
            showMessage(error.message);
        } finally {
            registerButton.disabled = false;
        }
    });

    cancelButton.addEventListener("click", async () => {
        if (!confirm("Скасувати реєстрацію на цей показ?")) {
            return;
        }

        cancelButton.disabled = true;
        showMessage("");

        try {
            await apiRequest(
                `/api/screenings/${encodeURIComponent(screeningId)}/registration/`,
                { method: "DELETE" }
            );

            showMessage("Реєстрацію скасовано.");
            await loadPage();

        } catch (error) {
            showMessage(error.message);
        } finally {
            cancelButton.disabled = false;
        }
    });

    loadPage();
});
