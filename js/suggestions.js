document.addEventListener("DOMContentLoaded", () => {
    const suggestSection = document.getElementById("suggest-section");
    const searchForm = document.getElementById("film-search-form");
    const searchInput = document.getElementById("film-search");
    const suggestForm = document.getElementById("suggest-form");
    const filmSelect = document.getElementById("film-select");
    const commentInput = document.getElementById("suggest-comment");
    const suggestMessage = document.getElementById("suggest-message");

    const statusSelect = document.getElementById("filter-status");
    const orderingSelect = document.getElementById("filter-ordering");
    const list = document.getElementById("suggestions-list");
    const listMessage = document.getElementById("list-message");
    const loadMoreButton = document.getElementById("load-more");
    const logoutButton = document.getElementById("logout-button");

    const STATUS_LABELS = {
        open: "Голосування триває",
        accepted: "Прийнято",
        rejected: "Відхилено"
    };

    const isLoggedIn = Boolean(sessionStorage.getItem("accessToken"));
    let currentUsername = null;
    let nextPage = null;

    if (!isLoggedIn) {
        logoutButton.hidden = true;
        suggestSection.innerHTML = `
            <h2>Запропонувати фільм</h2>
            <p class="screening-info">Щоб пропонувати фільми й голосувати, потрібно увійти.</p>
            <a href="login.html" class="screening-link suggestion-login">Увійти</a>
        `;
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

    function getResults(data) {
        return Array.isArray(data) ? data : (data.results || []);
    }

    // Голос, голоси, голосів.
    function votesText(count) {
        const lastTwo = count % 100;
        const last = count % 10;

        if (lastTwo >= 11 && lastTwo <= 14) {
            return `${count} голосів`;
        }

        if (last === 1) {
            return `${count} голос`;
        }

        if (last >= 2 && last <= 4) {
            return `${count} голоси`;
        }

        return `${count} голосів`;
    }

    async function loadCurrentUser() {
        if (!isLoggedIn) {
            return;
        }

        try {
            const user = await apiRequest("/api/users/me/");
            currentUsername = user.username;
        } catch (error) {
            currentUsername = null;
        }
    }

    async function loadFilmCatalog(search = "") {
        if (!isLoggedIn) {
            return;
        }

        filmSelect.innerHTML = '<option value="">Завантаження...</option>';

        try {
            const endpoint = search
                ? `/api/films/?search=${encodeURIComponent(search)}`
                : "/api/films/";

            const films = getResults(await apiRequest(endpoint));

            if (films.length === 0) {
                filmSelect.innerHTML = '<option value="">Фільмів не знайдено</option>';
                return;
            }

            filmSelect.innerHTML =
                '<option value="">Обери фільм</option>' +
                films.map((film) => `
                    <option value="${escapeHTML(film.id)}">
                        ${escapeHTML(film.title)} (${escapeHTML(film.release_year)})
                    </option>
                `).join("");

        } catch (error) {
            filmSelect.innerHTML = '<option value="">Не вдалося завантажити каталог</option>';
        }
    }

    function renderSuggestion(suggestion) {
        const film = suggestion.film_details || {};
        const isOpen = suggestion.status === "open";
        const isMine = currentUsername && suggestion.suggested_by === currentUsername;

        let voteButton = "";

        if (isLoggedIn && isOpen) {
            voteButton = suggestion.has_voted
                ? `<button type="button" class="screenings-reset vote-button voted" data-id="${escapeHTML(suggestion.id)}" data-voted="true">
                       ✓ Твій голос враховано
                   </button>`
                : `<button type="button" class="auth-button vote-button" data-id="${escapeHTML(suggestion.id)}" data-voted="false">
                       Голосувати
                   </button>`;
        }

        return `
            <article class="registration-card">
                <div class="registration-info">
                    <span class="screening-status suggestion-status-${escapeHTML(suggestion.status)}">
                        ${escapeHTML(STATUS_LABELS[suggestion.status] || suggestion.status)}
                    </span>

                    <h3>${escapeHTML(film.title)}</h3>

                    <p class="film-card-meta">
                        ${escapeHTML(film.release_year)}
                        ${film.country ? `· ${escapeHTML(film.country)}` : ""}
                        · пропонує ${escapeHTML(suggestion.suggested_by)}
                    </p>

                    ${suggestion.comment
                        ? `<p class="film-card-description">${escapeHTML(suggestion.comment)}</p>`
                        : ""}
                </div>

                <div class="registration-actions suggestion-actions">
                    <span class="suggestion-votes">${escapeHTML(votesText(suggestion.votes_count))}</span>

                    ${voteButton}

                    ${isMine
                        ? `<button type="button" class="screenings-reset delete-suggestion" data-id="${escapeHTML(suggestion.id)}">
                               Видалити
                           </button>`
                        : ""}
                </div>
            </article>
        `;
    }

    function buildEndpoint() {
        const params = new URLSearchParams();

        if (statusSelect.value) {
            params.set("status", statusSelect.value);
        }

        if (orderingSelect.value) {
            params.set("ordering", orderingSelect.value);
        }

        const query = params.toString();
        return query ? `/api/suggestions/?${query}` : "/api/suggestions/";
    }

    // append = true - дописуємо наступну сторінку до вже показаних.
    async function loadSuggestions(endpoint = buildEndpoint(), append = false) {
        if (!append) {
            list.innerHTML = "<p>Завантаження пропозицій...</p>";
        }

        loadMoreButton.hidden = true;

        try {
            const data = await apiRequest(endpoint);
            const suggestions = getResults(data);

            nextPage = data.next ? data.next.replace(API_URL, "") : null;

            const html = suggestions.map(renderSuggestion).join("");

            if (append) {
                list.insertAdjacentHTML("beforeend", html);
            } else if (suggestions.length === 0) {
                list.innerHTML = '<p class="empty-films">Пропозицій поки немає.</p>';
            } else {
                list.innerHTML = html;
            }

            loadMoreButton.hidden = !nextPage;

        } catch (error) {
            list.innerHTML = `<p class="empty-films">${escapeHTML(error.message)}</p>`;
        }
    }

    if (isLoggedIn) {
        searchForm.addEventListener("submit", (event) => {
            event.preventDefault();
            loadFilmCatalog(searchInput.value.trim());
        });

        suggestForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            suggestMessage.textContent = "";

            try {
                await apiRequest("/api/suggestions/", {
                    method: "POST",
                    body: JSON.stringify({
                        film: Number(filmSelect.value),
                        comment: commentInput.value.trim()
                    })
                });

                suggestMessage.textContent = "Дякуємо! Пропозицію додано.";
                suggestForm.reset();
                await loadSuggestions();

            } catch (error) {
                suggestMessage.textContent = error.message;
            }
        });
    }

    // Одна обробка кліку на весь список - працює і для карток, доданих пізніше.
    list.addEventListener("click", async (event) => {
        const voteButton = event.target.closest(".vote-button");
        const deleteButton = event.target.closest(".delete-suggestion");

        if (!voteButton && !deleteButton) {
            return;
        }

        listMessage.textContent = "";

        try {
            if (voteButton) {
                voteButton.disabled = true;

                await apiRequest(
                    `/api/suggestions/${encodeURIComponent(voteButton.dataset.id)}/vote/`,
                    { method: voteButton.dataset.voted === "true" ? "DELETE" : "POST" }
                );
            }

            if (deleteButton) {
                if (!confirm("Видалити цю пропозицію?")) {
                    return;
                }

                deleteButton.disabled = true;

                await apiRequest(
                    `/api/suggestions/${encodeURIComponent(deleteButton.dataset.id)}/`,
                    { method: "DELETE" }
                );

                listMessage.textContent = "Пропозицію видалено.";
            }

            await loadSuggestions();

        } catch (error) {
            listMessage.textContent = error.message;
            await loadSuggestions();
        }
    });

    statusSelect.addEventListener("change", () => {
        loadSuggestions();
    });

    orderingSelect.addEventListener("change", () => {
        loadSuggestions();
    });

    loadMoreButton.addEventListener("click", () => {
        if (nextPage) {
            loadSuggestions(nextPage, true);
        }
    });

    async function init() {
        await loadCurrentUser();
        await Promise.all([loadFilmCatalog(), loadSuggestions()]);
    }

    init();
});
