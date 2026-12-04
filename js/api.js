const API_URL = "http://127.0.0.1:8000";

async function apiRequest(endpoint, options = {}, retry = true) {
    const accessToken = sessionStorage.getItem("accessToken");

    const headers = {
        "Content-Type": "application/json",
        ...options.headers
    };

    if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });

    // Якщо access-токен прострочений — пробуємо його оновити.
    if (response.status === 401 && retry && !endpoint.startsWith("/api/token/")) {
        const refreshToken = sessionStorage.getItem("refreshToken");

        if (!refreshToken) {
            logout();
            throw new Error("Сесія завершилася. Увійдіть повторно.");
        }

        try {
            const refreshResponse = await fetch(
                `${API_URL}/api/token/refresh/`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        refresh: refreshToken
                    })
                }
            );

            const refreshData = await refreshResponse.json();

            if (!refreshResponse.ok || !refreshData.access) {
                throw new Error("Не вдалося оновити токен.");
            }

            sessionStorage.setItem("accessToken", refreshData.access);

            // Повторюємо початковий запит з новим access-токеном.
            return await apiRequest(endpoint, options, false);

        } catch (error) {
            logout();
            throw new Error("Сесія завершилася. Увійдіть повторно.");
        }
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message = Object.entries(data)
            .map(([field, errors]) => {
                const text = Array.isArray(errors)
                    ? errors.join(" ")
                    : String(errors);

                return `${field}: ${text}`;
            })
            .join("\n");

        throw new Error(message || "Сталася помилка запиту.");
    }

    return data;
}

function logout() {
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
    window.location.href = "login.html";
}
