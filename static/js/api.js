const ApiClient = {
    getToken() {
        return localStorage.getItem(CONFIG.TOKEN_KEY);
    },

    setSession(token, user, fallbackEmail) {
        localStorage.setItem(CONFIG.TOKEN_KEY, token);
        const email = user?.email || fallbackEmail;
        if (email) {
            localStorage.setItem(CONFIG.USER_EMAIL_KEY, email);
        }
        if (user) {
            localStorage.setItem(CONFIG.USER_PROFILE_KEY, JSON.stringify(user));
        }
    },

    clearSession() {
        localStorage.removeItem(CONFIG.TOKEN_KEY);
        localStorage.removeItem(CONFIG.USER_EMAIL_KEY);
        localStorage.removeItem(CONFIG.USER_PROFILE_KEY);
    },

    async request(path, options = {}) {
        const headers = {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        };

        const token = this.getToken();
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        const response = await fetch(`${CONFIG.API_BASE_URL}${path}`, {
            ...options,
            headers,
        });

        let data = {};
        try {
            data = await response.json();
        } catch (_err) {
            data = {};
        }

        if (response.status === 401 && !options.skipAuthRedirect) {
            this.clearSession();
            window.location.href = "/";
            throw new Error(data.error || "Sessiya muddati tugagan");
        }

        if (!response.ok) {
            const detailMsg = data.details
                ? Object.values(data.details).flat().join(" ")
                : "";
            throw new Error(detailMsg || data.error || "So'rovda xatolik yuz berdi");
        }

        return data;
    },
};
