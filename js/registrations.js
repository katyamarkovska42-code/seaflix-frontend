document.addEventListener("DOMContentLoaded", () => {
    if (!sessionStorage.getItem("accessToken")) {
        window.location.href = "login.html";
        return;
    }

    const list = document.getElementById("registrations-list");
    const message = document.getElementById("registrations-message");
    const loadMoreButton = document.getElementById("load-more");
    const logoutButton = document.getElementById("logout-button");

    const REGISTRATION_LABELS = {
        registered: "Зареєстровано",
        waitlisted: "У черзі"
    };

    let nextPage = null;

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

    // Дата і час показу за київським часом.
    function formatDateTime(value) {
        return new Date(value).toLocaleString("uk-UA", {
            timeZone: "Europe/Kyiv",
            day: "numeric",
            month: "long",
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function renderRegistration(registration) {
        const screening = registration.screening_details || {};
        const film = screening.film_details || {};
        const auditorium = screening.auditorium_details || {};
        const isCancelled = screening.status === "cancelled";

        return `
            <article class="registration-card">
                <div class="registration-info">
                    <span class="screening-status registration-status-${escapeHTML(registration.status)}">
                        ${escapeHTML(REGISTRATION_LABELS[registration.status] || registration.status)}
                    </span>

                    ${isCancelled
                        ? '<span class="screening-status screening-status-cancelled">Показ скасовано</span>'
                        : ""}

                    <h3>${escapeHTML(film.title)}</h3>

                    <p class="film-card-meta">
                        ${escapeHTML(formatDateTime(screening.starts_at))}
                    </p>

                    <p class="film-card-description">
                        ${escapeHTML(auditorium.name)}, ${escapeHTML(auditorium.building)}
                    </p>
                </div>

                <div class="registration-actions">
                    <a href="screening.html?id=${encodeURIComponent(registration.screening)}" class="screening-link">
                        Детальніше
                    </a>

                    ${screening.status === "scheduled"
                        ? `<button type="button" class="screenings-reset cancel-registration" data-id="${escapeHTML(registration.screening)}">
                               Скасувати
                           </button>`
                        : ""}
                </div>
            </article>
        `;
    }

    // append = true - дописуємо наступну сторінку до вже показаних.
    async function loadRegistrations(endpoint = "/api/my-registrations/", append = false) {
        if (!append) {
            list.innerHTML = "<p>Завантаження реєстрацій...</p>";
        }

        loadMoreButton.hidden = true;

        try {
            const data = await apiRequest(endpoint);
            const registrations = Array.isArray(data) ? data : (data.results || []);

            nextPage = data.next ? data.next.replace(API_URL, "") : null;

            const html = registrations.map(renderRegistration).join("");

            if (append) {
                list.insertAdjacentHTML("beforeend", html);
            } else if (registrations.length === 0) {
                list.innerHTML = `
                    <p class="empty-films">
                        Реєстрацій поки немає.
                        <a href="screenings.html" class="registration-empty-link">Обрати показ</a>
                    </p>
                `;
            } else {
                list.innerHTML = html;
            }

            loadMoreButton.hidden = !nextPage;

        } catch (error) {
            list.innerHTML = `<p class="empty-films">${escapeHTML(error.message)}</p>`;
        }
    }

    // Одна обробка кліку на весь список - працює і для карток, доданих пізніше.
    list.addEventListener("click", async (event) => {
        const button = event.target.closest(".cancel-registration");

        if (!button) {
            return;
        }

        if (!confirm("Скасувати реєстрацію на цей показ?")) {
            return;
        }

        button.disabled = true;
        message.textContent = "";

        try {
            await apiRequest(
                `/api/screenings/${encodeURIComponent(button.dataset.id)}/registration/`,
                { method: "DELETE" }
            );

            message.textContent = "Реєстрацію скасовано.";
            await loadRegistrations();

        } catch (error) {
            message.textContent = error.message;
            button.disabled = false;
        }
    });

    loadMoreButton.addEventListener("click", () => {
        if (nextPage) {
            loadRegistrations(nextPage, true);
        }
    });

    loadRegistrations();
});
