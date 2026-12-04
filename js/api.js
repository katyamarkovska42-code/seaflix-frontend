const API_URL = "http://127.0.0.1:8000";

async function apiRequest(endpoint, options = {}) {
    const token = sessionStorage.getItem("accessToken");

    const headers = {
        "Content-Type": "application/json",
        ...options.headers
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });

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
