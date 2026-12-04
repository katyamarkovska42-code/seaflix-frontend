document.addEventListener("DOMContentLoaded", async () => {
    const token = sessionStorage.getItem("accessToken");

    if (!token) {
        window.location.href = "login.html";
        return;
    }

    const searchForm = document.getElementById("film-search-form");
    const searchInput = document.getElementById("film-search");
    const filmSelect = document.getElementById("film-select");
    const addFilmForm = document.getElementById("add-film-form");

    const wantList = document.getElementById("want-to-watch-list");
    const watchedList = document.getElementById("watched-list");

    const message = document.getElementById("film-search-message");
    const logoutButton = document.getElementById("logout-button");

    let availableFilms = [];

    // Отримуємо масив із відповіді Django REST Framework.
    function getResults(data) {
        return Array.isArray(data) ? data : (data.results || []);
    }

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

    // Дозволяємо використовувати для постерів лише HTTP(S)-адреси.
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

    // Показуємо повідомлення.
    function showMessage(text) {
        message.textContent = text;
    }

    // Завантажуємо каталог фільмів.
    async function loadFilmCatalog(search = "") {
        filmSelect.innerHTML = '<option value="">Завантаження...</option>';

        try {
            const endpoint = search
                ? `/api/films/?search=${encodeURIComponent(search)}`
                : "/api/films/";

            const data = await apiRequest(endpoint);

            availableFilms = getResults(data);

            filmSelect.innerHTML = "";

            if (availableFilms.length === 0) {
                filmSelect.innerHTML =
                    '<option value="">Фільмів не знайдено</option>';

                showMessage("За цим запитом нічого не знайдено.");
                return;
            }

            filmSelect.innerHTML =
                '<option value="">Обери фільм...</option>';

            availableFilms.forEach((film) => {
                const option = document.createElement("option");

                option.value = film.id;
                option.textContent =
                    `${film.title} (${film.release_year})`;

                filmSelect.appendChild(option);
            });

            showMessage(`Знайдено фільмів: ${availableFilms.length}`);

        } catch (error) {
            filmSelect.innerHTML =
                '<option value="">Не вдалося завантажити каталог</option>';

            showMessage("Помилка завантаження каталогу: " + error.message);
        }
    }

    // Завантажуємо особисті списки.
    async function loadMyFilms() {
        wantList.innerHTML = "<p>Завантаження...</p>";
        watchedList.innerHTML = "<p>Завантаження...</p>";

        try {
            const data = await apiRequest("/api/my-films/");
            const entries = getResults(data);

            // API особистих списків повертає ID фільму.
            // Тому додатково завантажуємо інформацію про кожен фільм.
            const filmsWithDetails = await Promise.all(
                entries.map(async (entry) => {
                    try {
                        const film = await apiRequest(
                            `/api/films/${entry.film}/`
                        );

                        return {
                            ...entry,
                            filmDetails: film
                        };
                    } catch (error) {
                        return {
                            ...entry,
                            filmDetails: null
                        };
                    }
                })
            );

            const wantToWatch = filmsWithDetails.filter(
                (entry) => entry.status === "want_to_watch"
            );

            const watched = filmsWithDetails.filter(
                (entry) => entry.status === "watched"
            );

            renderFilmList(wantToWatch, wantList);
            renderFilmList(watched, watchedList);

        } catch (error) {
            wantList.innerHTML =
                '<p class="empty-films">Не вдалося завантажити список.</p>';

            watchedList.innerHTML =
                '<p class="empty-films">Не вдалося завантажити список.</p>';

            showMessage("Помилка: " + error.message);
        }
    }

    // Відображаємо картки фільмів.
    function renderFilmList(entries, container) {
        if (entries.length === 0) {
            container.innerHTML =
                '<p class="empty-films">Тут поки немає фільмів.</p>';
            return;
        }

        container.innerHTML = entries.map((entry) => {
            const film = entry.filmDetails;

            if (!film) {
                return `
                    <article class="film-card">
                        <div class="film-card-content">
                            <h3>Фільм #${entry.film}</h3>
                            <p class="film-card-description">
                                Не вдалося завантажити інформацію про фільм.
                            </p>
                            <button
                                class="delete-film-button"
                                data-action="delete"
                                data-id="${entry.id}"
                            >
                                Видалити
                            </button>
                        </div>
                    </article>
                `;
            }

            const poster = safeImageURL(film.poster_url);
            const imageHTML = poster
                ? `<img src="${poster}" alt="Постер ${escapeHTML(film.title)}">`
                : "";

            const description = film.description
                ? escapeHTML(film.description)
                : "Опис поки відсутній.";

            const ratingOptions = [1, 2, 3, 4, 5].map((number) => `
                <option
                    value="${number}"
                    ${Number(entry.rating) === number ? "selected" : ""}
                >
                    ${number} / 5
                </option>
            `).join("");

            return `
                <article class="film-card">
                    ${imageHTML}

                    <div class="film-card-content">
                        <h3>${escapeHTML(film.title)}</h3>

                        <p class="film-card-meta">
                            ${escapeHTML(film.release_year)}
                            ${film.country ? " · " + escapeHTML(film.country) : ""}
                            · ${escapeHTML(film.duration_minutes)} хв.
                        </p>

                        <p class="film-card-description">
                            ${description}
                        </p>

                        <label>Статус</label>

                        <select
                            class="film-status-select"
                            data-id="${entry.id}"
                        >
                            <option
                                value="want_to_watch"
                                ${entry.status === "want_to_watch" ? "selected" : ""}
                            >
                                Хочу переглянути
                            </option>

                            <option
                                value="watched"
                                ${entry.status === "watched" ? "selected" : ""}
                            >
                                Переглянуто
                            </option>
                        </select>

                        <label>Оцінка</label>

                        <select
                            class="film-rating-select"
                            data-id="${entry.id}"
                            ${entry.status !== "watched" ? "disabled" : ""}
                        >
                            <option value="">Без оцінки</option>
                            ${ratingOptions}
                        </select>

                        <div class="film-card-actions">
                            <button
                                class="save-film-button"
                                data-action="save"
                                data-id="${entry.id}"
                            >
                                Зберегти
                            </button>

                            <button
                                class="delete-film-button"
                                data-action="delete"
                                data-id="${entry.id}"
                            >
                                Видалити
                            </button>
                        </div>
                    </div>
                </article>
            `;
        }).join("");
    }

    // Пошук фільмів.
    searchForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const search = searchInput.value.trim();

        await loadFilmCatalog(search);
    });

    // Додаємо фільм до особистого списку.
    addFilmForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const filmId = filmSelect.value;

        if (!filmId) {
            showMessage("Спочатку обери фільм.");
            return;
        }

        try {
            await apiRequest("/api/my-films/", {
                method: "POST",
                body: JSON.stringify({
                    film: Number(filmId),
                    status: "want_to_watch"
                })
            });

            showMessage("Фільм успішно додано!");
            await loadMyFilms();

        } catch (error) {
            showMessage("Не вдалося додати фільм: " + error.message);
        }
    });

    // Зміна доступності оцінки залежно від статусу.
    document.addEventListener("change", (event) => {
        if (!event.target.classList.contains("film-status-select")) {
            return;
        }

        const card = event.target.closest(".film-card");
        const ratingSelect = card.querySelector(".film-rating-select");

        const isWatched = event.target.value === "watched";

        ratingSelect.disabled = !isWatched;

        if (!isWatched) {
            ratingSelect.value = "";
        }
    });

    // Збереження змін або видалення фільму.
    document.addEventListener("click", async (event) => {
        const button = event.target.closest("button[data-action]");

        if (!button) {
            return;
        }

        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "save") {
            const card = button.closest(".film-card");

            const status = card.querySelector(
                ".film-status-select"
            ).value;

            const ratingValue = card.querySelector(
                ".film-rating-select"
            ).value;

            const rating = status === "watched" && ratingValue
                ? Number(ratingValue)
                : null;

            try {
                await apiRequest(`/api/my-films/${id}/`, {
                    method: "PATCH",
                    body: JSON.stringify({
                        status,
                        rating
                    })
                });

                showMessage("Зміни успішно збережено!");
                await loadMyFilms();

            } catch (error) {
                showMessage("Помилка збереження: " + error.message);
            }
        }

        if (action === "delete") {
            const confirmed = confirm(
                "Ти справді хочеш видалити цей фільм зі свого списку?"
            );

            if (!confirmed) {
                return;
            }

            try {
                await apiRequest(`/api/my-films/${id}/`, {
                    method: "DELETE"
                });

                showMessage("Фільм видалено зі списку.");
                await loadMyFilms();

            } catch (error) {
                showMessage("Помилка видалення: " + error.message);
            }
        }
    });

    // Вихід з акаунта.
    logoutButton.addEventListener("click", () => {
        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("refreshToken");

        window.location.href = "login.html";
    });

    // Початкове завантаження сторінки.
    await loadFilmCatalog();
    await loadMyFilms();
});
