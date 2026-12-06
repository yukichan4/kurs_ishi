document.addEventListener("DOMContentLoaded", async () => {
    const form = document.getElementById("auth-form");
    const submitBtn = document.getElementById("auth-submit-btn");
    const alertBox = document.getElementById("auth-alert");
    const tabButtons = document.querySelectorAll(".tab-btn");
    const passwordInput = document.getElementById("password");
    const togglePasswordBtn = document.getElementById("toggle-password");

    const lookupForm = document.getElementById("lookup-form");
    const lookupSubmitBtn = document.getElementById("lookup-submit-btn");
    const lookupAlert = document.getElementById("lookup-alert");
    const lookupResult = document.getElementById("lookup-result");
    const lookupVisual = document.getElementById("lookup-visual");
    const toggleJsonBtn = document.getElementById("toggle-json-btn");
    const fillSampleBtn = document.getElementById("fill-sample-lookup");

    const currentYear = new Date().getFullYear();
    const birthYearInput = document.getElementById("birth_year");
    const lookupBirthYearInput = document.getElementById("lookup_birth_year");
    if (birthYearInput) birthYearInput.max = String(currentYear);
    if (lookupBirthYearInput) lookupBirthYearInput.max = String(currentYear);

    let mode = "login";

    function showAlert(box, message, type = "error") {
        box.textContent = message;
        box.className = `alert alert-${type}`;
    }

    function hideAlert(box) {
        box.className = "alert hidden";
    }

    function getBmiInfo(bmi) {
        if (bmi < 18.5) return { label: "Kam vazn", cls: "bmi-under" };
        if (bmi < 25) return { label: "Me'yor", cls: "bmi-normal" };
        if (bmi < 30) return { label: "Ortiqcha vazn", cls: "bmi-over" };
        return { label: "Semizlik", cls: "bmi-obese" };
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    // Check existing token on load
    const existingToken = ApiClient.getToken();
    if (existingToken) {
        try {
            await ApiClient.request("/metrics", { skipAuthRedirect: true });
            window.location.href = "/dashboard";
            return;
        } catch (_err) {
            ApiClient.clearSession();
        }
    }

    if (togglePasswordBtn && passwordInput) {
        togglePasswordBtn.addEventListener("click", () => {
            const isHidden = passwordInput.type === "password";
            passwordInput.type = isHidden ? "text" : "password";
            togglePasswordBtn.textContent = isHidden ? "Yashirish" : "Ko'rsatish";
        });
    }

    tabButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            tabButtons.forEach((b) => {
                b.classList.remove("active");
                b.setAttribute("aria-selected", "false");
            });
            btn.classList.add("active");
            btn.setAttribute("aria-selected", "true");
            mode = btn.dataset.mode;
            passwordInput.autocomplete = mode === "login" ? "current-password" : "new-password";
            submitBtn.textContent = mode === "login" ? "Kirish" : "Ro'yxatdan o'tish";
            hideAlert(alertBox);
        });
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        hideAlert(alertBox);

        const firstName = document.getElementById("first_name").value.trim();
        const lastName = document.getElementById("last_name").value.trim();
        const birthYear = parseInt(birthYearInput.value, 10);
        const email = document.getElementById("email").value.trim();
        const password = passwordInput.value;

        if (!firstName || !lastName || Number.isNaN(birthYear)) {
            showAlert(alertBox, "Ism, familiya va tug'ilgan yilni kiriting.");
            return;
        }

        if (!email || !password) {
            showAlert(alertBox, "Email va parolni kiriting.");
            return;
        }

        const payload = {
            first_name: firstName,
            last_name: lastName,
            birth_year: birthYear,
            email,
            password,
        };

        submitBtn.disabled = true;
        submitBtn.textContent = "Yuklanmoqda...";

        try {
            const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
            const data = await ApiClient.request(endpoint, {
                method: "POST",
                body: JSON.stringify(payload),
                skipAuthRedirect: true,
            });

            ApiClient.setSession(data.access_token, data.user, email);
            window.location.href = "/dashboard";
        } catch (err) {
            showAlert(alertBox, err.message);
            submitBtn.disabled = false;
            submitBtn.textContent = mode === "login" ? "Kirish" : "Ro'yxatdan o'tish";
        }
    });

    if (toggleJsonBtn) {
        toggleJsonBtn.addEventListener("click", () => {
            const hidden = lookupResult.classList.toggle("hidden");
            toggleJsonBtn.textContent = hidden ? "JSON ko'rish" : "JSON yashirish";
        });
    }

    function renderLookupVisual(data) {
        const person = data.person || {};
        const logs = Array.isArray(data.logs) ? [...data.logs].reverse() : [];
        const summary = data.summary || {};
        const latest = summary.latest;

        document.getElementById("lookup-person-name").textContent =
            `${person.first_name || ""} ${person.last_name || ""}`.trim() || "Foydalanuvchi";
        document.getElementById("lookup-person-meta").textContent =
            person.birth_year ? `Tug'ilgan yili: ${person.birth_year}` : "";

        document.getElementById("lookup-kpi-count").textContent = summary.count ?? logs.length;

        if (latest) {
            const info = getBmiInfo(latest.bmi);
            document.getElementById("lookup-kpi-weight").textContent = `${latest.weight_kg} kg`;
            document.getElementById("lookup-kpi-height").textContent = `${latest.height_cm} sm`;
            document.getElementById("lookup-kpi-bmi").innerHTML =
                `${latest.bmi} <span class="bmi-pill ${info.cls}">${info.label}</span>`;
        } else {
            document.getElementById("lookup-kpi-weight").textContent = "--";
            document.getElementById("lookup-kpi-height").textContent = "--";
            document.getElementById("lookup-kpi-bmi").textContent = "--";
        }

        const tbody = document.getElementById("lookup-tbody");
        if (!logs.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="empty-state">Hozircha o'lchov yozuvlari kiritilmagan.</td></tr>`;
        } else {
            tbody.innerHTML = logs
                .map((item) => {
                    const info = getBmiInfo(item.bmi);
                    return `
                        <tr>
                            <td>${escapeHtml(item.recorded_date)}</td>
                            <td>${escapeHtml(item.weight_kg)} kg</td>
                            <td>${escapeHtml(item.height_cm)} sm</td>
                            <td><strong>${escapeHtml(item.bmi)}</strong></td>
                            <td><span class="bmi-pill ${info.cls}">${info.label}</span></td>
                        </tr>
                    `;
                })
                .join("");
        }

        if (lookupVisual) {
            lookupVisual.classList.remove("hidden");
        }
    }

    if (fillSampleBtn && lookupForm) {
        fillSampleBtn.addEventListener("click", () => {
            document.getElementById("lookup_first_name").value = "Sardor";
            document.getElementById("lookup_last_name").value = "Toshmatov";
            document.getElementById("lookup_birth_year").value = "1999";
            lookupForm.requestSubmit();
        });
    }

    if (lookupForm) {
        lookupForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            hideAlert(lookupAlert);
            if (lookupResult) lookupResult.classList.add("hidden");
            if (lookupVisual) lookupVisual.classList.add("hidden");
            if (toggleJsonBtn) toggleJsonBtn.textContent = "JSON ko'rish";

            const firstName = document.getElementById("lookup_first_name").value.trim();
            const lastName = document.getElementById("lookup_last_name").value.trim();
            const birthYear = parseInt(lookupBirthYearInput.value, 10);

            if (!firstName || !lastName || Number.isNaN(birthYear)) {
                showAlert(lookupAlert, "Ism, familiya va tug'ilgan yilni to'liq kiriting.");
                return;
            }

            if (lookupSubmitBtn) {
                lookupSubmitBtn.disabled = true;
                lookupSubmitBtn.textContent = "Qidirilmoqda...";
            }

            try {
                const data = await ApiClient.request("/metrics/lookup", {
                    method: "POST",
                    body: JSON.stringify({
                        first_name: firstName,
                        last_name: lastName,
                        birth_year: birthYear,
                    }),
                    skipAuthRedirect: true,
                });
                if (lookupResult) {
                    lookupResult.textContent = JSON.stringify(data, null, 2);
                }
                if (lookupVisual) {
                    renderLookupVisual(data);
                } else if (lookupResult) {
                    lookupResult.classList.remove("hidden");
                }
            } catch (err) {
                showAlert(lookupAlert, err.message);
            } finally {
                if (lookupSubmitBtn) {
                    lookupSubmitBtn.disabled = false;
                    lookupSubmitBtn.textContent = "Qidirish";
                }
            }
        });
    }
});
