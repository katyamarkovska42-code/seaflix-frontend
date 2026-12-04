document.addEventListener("DOMContentLoaded", () => {
    const donationForm = document.getElementById("donation-form");
    const amountInput = document.getElementById("donation-amount");
    const currencySelect = document.getElementById("donation-currency");
    const message = document.getElementById("donation-message");
    const donationsList = document.getElementById("donations-list");

    const token = sessionStorage.getItem("accessToken");

    if (!token) {
        window.location.href = "login.html";
        return;
    }

    async function loadDonations() {
        try {
            const donations = await apiRequest("/api/donations/");
            const items = Array.isArray(donations)
                ? donations
                : donations.results || [];

            donationsList.innerHTML = "";

            if (items.length === 0) {
                donationsList.textContent = "У тебе поки немає донатів.";
                return;
            }

            items.forEach((donation) => {
                const item = document.createElement("div");
                item.className = "donation-card";

                const amount = document.createElement("p");
                amount.textContent =
                    `${donation.amount} ${donation.currency}`;

                const status = document.createElement("p");
                const statusNames = {
                    pending: "Очікує оплати",
                    completed: "Успішно",
                    failed: "Неуспішно"
                };
                status.textContent =
                    `Статус: ${statusNames[donation.status] || donation.status}`;

                item.append(amount, status);

                if (donation.status === "pending") {
                    const payButton = document.createElement("button");
                    payButton.textContent = "Оплатити";

                    payButton.addEventListener("click", () => {
                        payDonation(donation.id, payButton);
                    });

                    item.appendChild(payButton);
                }

                donationsList.appendChild(item);
            });
        } catch (error) {
            donationsList.textContent =
                "Не вдалося завантажити історію донатів: " + error.message;
        }
    }

    async function payDonation(id, button) {
        button.disabled = true;
        message.textContent = "Підготовка оплати...";

        try {
            const payment = await apiRequest(
                `/api/donations/${id}/pay/`,
                { method: "POST" }
            );

            const form = document.createElement("form");
            form.method = "POST";
            form.action = payment.checkout_url;

            const dataInput = document.createElement("input");
            dataInput.type = "hidden";
            dataInput.name = "data";
            dataInput.value = payment.data;

            const signatureInput = document.createElement("input");
            signatureInput.type = "hidden";
            signatureInput.name = "signature";
            signatureInput.value = payment.signature;

            form.append(dataInput, signatureInput);
            document.body.appendChild(form);
            form.submit();
        } catch (error) {
            message.textContent = "Помилка оплати: " + error.message;
            button.disabled = false;
        }
    }

    donationForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const amount = amountInput.value.trim();
        const currency = currencySelect.value;

        message.textContent = "";

        if (!amount || Number(amount) <= 0) {
            message.textContent = "Введи коректну суму донату.";
            return;
        }

        const submitButton = donationForm.querySelector(
            'button[type="submit"]'
        );
        submitButton.disabled = true;

        try {
            const donation = await apiRequest("/api/donations/", {
                method: "POST",
                body: JSON.stringify({
                    amount: amount,
                    currency: currency
                })
            });

            message.textContent = "Донат створено! Тепер можна перейти до оплати.";
            donationForm.reset();

            await loadDonations();
        } catch (error) {
            message.textContent = "Не вдалося створити донат: " + error.message;
        } finally {
            submitButton.disabled = false;
        }
    });

    loadDonations();
});
