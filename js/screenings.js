document.addEventListener("DOMContentLoaded", () => {
    const list = document.getElementById("screenings-list");
    const dateInput = document.getElementById("filter-date");
    const statusSelect = document.getElementById("filter-status");
    const resetButton = document.getElementById("filter-reset");
    const loadMoreButton = document.getElementById("load-more");
    const logoutButton = document.getElementById("logout-button");

    const STATUS_LABELS = {
        scheduled: "Заплановано",
        cancelled: "Скасовано",
        completed: "Завершено"
    };

    let nextPage = null;

    // Кнопка "Вийти" потрібна лише тому, хто увійшов.
    if (!sessionStorage.getItem("accessToken")) {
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

    function seatsText(screening) {
        if (screening.status !== "scheduled") {
            return "";
        }

        if (screening.available_seats > 0) {
            return `Вільних місць: ${screening.available_seats}`;
        }

        return "Місць немає - можна стати в чергу";
    }

    function renderScreening(screening) {
        const film = screening.film_details || {};
        const auditorium = screening.auditorium_details || {};
        const poster = safeImageURL(film.poster_url);

        return `
            <article class="film-card screening-card">
                ${poster
                    ? `<img src="${poster}" alt="${escapeHTML(film.title)}">`
                    : '<div class="screening-no-poster">SEATFLIX</div>'}

                <div class="film-card-content">
                    <span class="screening-status screening-status-${escapeHTML(screening.status)}">
                        ${escapeHTML(STATUS_LABELS[screening.status] || screening.status)}
                    </span>

                    <h3>${escapeHTML(film.title)}</h3>

                    <p class="film-card-meta">
                        ${escapeHTML(formatDateTime(screening.starts_at))}
                    </p>

                    <p class="film-card-description">
                        ${escapeHTML(auditorium.name)}, ${escapeHTML(auditorium.building)}
                    </p>

                    <p class="screening-seats">${escapeHTML(seatsText(screening))}</p>

                    <a href="screening.html?id=${encodeURIComponent(screening.id)}" class="screening-link">
                        Детальніше
                    </a>
                </div>
            </article>
        `;
    }

    function buildEndpoint() {
        const params = new URLSearchParams();

        if (dateInput.value) {
            params.set("date", dateInput.value);
        }

        if (statusSelect.value) {
            params.set("status", statusSelect.value);
        }

        const query = params.toString();
        return query ? `/api/screenings/?${query}` : "/api/screenings/";
    }

    // append = true - дописуємо наступну сторінку до вже показаних.
    async function loadScreenings(endpoint, append = false) {
        if (!append) {
            list.innerHTML = "<p>Завантаження показів...</p>";
        }

        loadMoreButton.hidden = true;

        try {
            const data = await apiRequest(endpoint);
            const screenings = Array.isArray(data) ? data : (data.results || []);

            nextPage = data.next ? data.next.replace(API_URL, "") : null;

            const html = screenings.map(renderScreening).join("");

            if (append) {
                list.insertAdjacentHTML("beforeend", html);
            } else if (screenings.length === 0) {
                list.innerHTML = '<p class="empty-films">Показів не знайдено.</p>';
            } else {
                list.innerHTML = html;
            }

            loadMoreButton.hidden = !nextPage;

        } catch (error) {
            list.innerHTML = `<p class="empty-films">${escapeHTML(error.message)}</p>`;
        }
    }

    dateInput.addEventListener("change", () => {
        loadScreenings(buildEndpoint());
    });

    statusSelect.addEventListener("change", () => {
        loadScreenings(buildEndpoint());
    });

    resetButton.addEventListener("click", () => {
        dateInput.value = "";
        statusSelect.value = "scheduled";
        loadScreenings(buildEndpoint());
    });

    loadMoreButton.addEventListener("click", () => {
        if (nextPage) {
            loadScreenings(nextPage, true);
        }
    });

    loadScreenings(buildEndpoint());
});
