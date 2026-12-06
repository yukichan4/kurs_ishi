document.addEventListener("DOMContentLoaded", () => {
    if (!ApiClient.getToken()) {
        window.location.href = "/";
        return;
    }

    const emailDisplay = document.getElementById("user-email-display");
    let displayLabel = localStorage.getItem(CONFIG.USER_EMAIL_KEY) || "";
    try {
        const profile = JSON.parse(localStorage.getItem(CONFIG.USER_PROFILE_KEY) || "null");
        if (profile && profile.first_name) {
            const yearPart = profile.birth_year ? ` (${profile.birth_year})` : "";
            displayLabel = `${profile.first_name} ${profile.last_name}${yearPart}`;
        }
    } catch (_err) {
        // fallback to email
    }
    emailDisplay.textContent = displayLabel;

    function formatLocalDate(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    }

    const todayStr = formatLocalDate(new Date());
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - CONFIG.DEFAULT_RANGE_DAYS);
    const fromDefault = formatLocalDate(thirtyDaysAgo);

    const filterFrom = document.getElementById("filter-from");
    const filterTo = document.getElementById("filter-to");
    const dateInput = document.getElementById("recorded_date");
    const weightInput = document.getElementById("weight_kg");
    const heightInput = document.getElementById("height_cm");
    const previewBox = document.getElementById("bmi-preview");
    const presetButtons = document.querySelectorAll(".preset-btn");
    const exportCsvBtn = document.getElementById("export-csv-btn");

    let currentLogsDesc = [];

    filterFrom.value = fromDefault;
    filterTo.value = todayStr;
    dateInput.value = todayStr;
    dateInput.max = todayStr;

    function updateBmiPreview() {
        const w = parseFloat(weightInput.value);
        const h = parseFloat(heightInput.value);
        if (w >= 20 && w <= 400 && h >= 50 && h <= 270) {
            const bmi = (w / ((h / 100) ** 2)).toFixed(2);
            const cls = UI.getBmiBadgeClass(Number(bmi));
            const label = UI.getBmiCategory(Number(bmi));
            previewBox.innerHTML = `Taxminiy BMI: <strong>${bmi}</strong> <span class="bmi-pill ${cls}">${label}</span>`;
        } else {
            previewBox.innerHTML = `Taxminiy BMI: <strong>--</strong>`;
        }
    }

    weightInput.addEventListener("input", updateBmiPreview);
    heightInput.addEventListener("input", updateBmiPreview);

    function handleEdit(item) {
        dateInput.value = item.recorded_date;
        weightInput.value = item.weight_kg;
        heightInput.value = item.height_cm;
        updateBmiPreview();
        const panel = document.getElementById("metric-form-panel");
        if (panel) {
            panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        weightInput.focus();
    }

    async function loadDashboard() {
        const params = new URLSearchParams();
        if (filterFrom.value) params.set("from", filterFrom.value);
        if (filterTo.value) params.set("to", filterTo.value);

        try {
            const data = await ApiClient.request(`/metrics?${params.toString()}`);
            const rawLogs = Array.isArray(data) ? data : data.logs || [];

            const logsAsc = [...rawLogs].sort((a, b) =>
                a.recorded_date.localeCompare(b.recorded_date)
            );
            const logsDesc = [...rawLogs].sort((a, b) =>
                b.recorded_date.localeCompare(a.recorded_date)
            );

            currentLogsDesc = logsDesc;

            if (!heightInput.value && logsAsc.length) {
                heightInput.value = logsAsc[logsAsc.length - 1].height_cm;
                updateBmiPreview();
            }

            UI.renderKpis(logsAsc, data.summary);
            UI.renderTable(logsDesc, handleEdit, handleDelete);
            MetricsChart.updateChart(logsAsc);
        } catch (err) {
            UI.showAlert(err.message, "error");
        }
    }

    async function handleDelete(recordedDate) {
        if (!confirm(`${recordedDate} sanasidagi yozuvni o'chirmoqchimisiz?`)) {
            return;
        }
        try {
            await ApiClient.request(`/metrics/${recordedDate}`, { method: "DELETE" });
            UI.showAlert("Yozuv o'chirildi", "success");
            await loadDashboard();
        } catch (err) {
            UI.showAlert(err.message, "error");
        }
    }

    presetButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            presetButtons.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");

            const days = btn.dataset.days;
            if (days === "all") {
                filterFrom.value = "";
                filterTo.value = "";
            } else {
                const end = new Date();
                const start = new Date();
                start.setDate(start.getDate() - parseInt(days, 10));
                filterFrom.value = formatLocalDate(start);
                filterTo.value = formatLocalDate(end);
            }
            loadDashboard();
        });
    });

    if (exportCsvBtn) {
        exportCsvBtn.addEventListener("click", () => {
            if (!currentLogsDesc.length) {
                UI.showAlert("Eksport qilish uchun yozuvlar yo'q.", "error");
                return;
            }
            const header = ["Sana", "Vazn (kg)", "Boy (sm)", "BMI", "Holat"];
            const rows = currentLogsDesc.map((item) => [
                item.recorded_date,
                item.weight_kg,
                item.height_cm,
                item.bmi,
                UI.getBmiCategory(item.bmi),
            ]);
            const csvContent = [header, ...rows].map((r) => r.join(",")).join("\n");
            const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `healthtrack_${todayStr}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        });
    }

    document.getElementById("metric-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const weight = parseFloat(weightInput.value);
        const height = parseFloat(heightInput.value);
        const recordedDate = dateInput.value || todayStr;

        if (Number.isNaN(weight) || weight < 20 || weight > 400) {
            UI.showAlert("Vazn 20 dan 400 kg gacha bo'lishi kerak.", "error");
            return;
        }
        if (Number.isNaN(height) || height < 50 || height > 270) {
            UI.showAlert("Bo'y 50 dan 270 sm gacha bo'lishi kerak.", "error");
            return;
        }
        if (recordedDate > todayStr) {
            UI.showAlert("Kelajakdagi sana kiritish mumkin emas.", "error");
            return;
        }

        const submitBtn = document.getElementById("metric-submit-btn");
        submitBtn.disabled = true;
        try {
            const res = await ApiClient.request("/metrics", {
                method: "POST",
                body: JSON.stringify({
                    weight_kg: weight,
                    height_cm: height,
                    recorded_date: recordedDate,
                }),
            });
            UI.showAlert(res.message || "Saqlandi", "success");
            await loadDashboard();
        } catch (err) {
            UI.showAlert(err.message, "error");
        } finally {
            submitBtn.disabled = false;
        }
    });

    document.getElementById("filter-form").addEventListener("submit", (e) => {
        e.preventDefault();
        presetButtons.forEach((b) => b.classList.remove("active"));
        loadDashboard();
    });

    document.getElementById("logout-btn").addEventListener("click", () => {
        ApiClient.clearSession();
        window.location.href = "/";
    });

    loadDashboard();
});
