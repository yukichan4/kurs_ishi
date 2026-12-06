const UI = {
    alertTimer: null,

    showAlert(message, type = "success") {
        const box = document.getElementById("dashboard-alert");
        box.textContent = message;
        box.className = `alert alert-${type}`;
        if (this.alertTimer) {
            clearTimeout(this.alertTimer);
        }
        this.alertTimer = setTimeout(() => {
            box.className = "alert hidden";
        }, 4000);
    },

    getBmiCategory(bmi) {
        if (bmi < 18.5) return "Kam vazn";
        if (bmi < 25) return "Me'yor";
        if (bmi < 30) return "Ortiqcha vazn";
        return "Semizlik";
    },

    getBmiBadgeClass(bmi) {
        if (bmi < 18.5) return "bmi-under";
        if (bmi < 25) return "bmi-normal";
        if (bmi < 30) return "bmi-over";
        return "bmi-obese";
    },

    getIdealWeightRange(heightCm) {
        const hM = heightCm / 100;
        const minKg = (18.5 * hM * hM).toFixed(1);
        const maxKg = (24.9 * hM * hM).toFixed(1);
        return `${minKg} – ${maxKg} kg`;
    },

    updateBmiGauge(latest) {
        const marker = document.getElementById("bmi-marker");
        const badge = document.getElementById("bmi-gauge-badge");
        const desc = document.getElementById("bmi-gauge-desc");
        if (!marker || !badge || !desc) return;

        if (!latest) {
            marker.classList.add("hidden");
            badge.textContent = "Ma'lumot yo'q";
            badge.className = "bmi-pill";
            desc.textContent = "BMI shkalasini ko'rish uchun kamida bitta o'lchov kiriting.";
            return;
        }

        const bmi = Number(latest.bmi);
        const minScale = 15;
        const maxScale = 40;
        const clamped = Math.min(maxScale, Math.max(minScale, bmi));
        const pct = ((clamped - minScale) / (maxScale - minScale)) * 100;

        marker.style.left = `${pct}%`;
        marker.classList.remove("hidden");
        badge.textContent = `${bmi} — ${this.getBmiCategory(bmi)}`;
        badge.className = `bmi-pill ${this.getBmiBadgeClass(bmi)}`;
        desc.textContent = `Bo'yingiz (${latest.height_cm} sm) uchun me'yoriy vazn oralig'i: ${this.getIdealWeightRange(latest.height_cm)}`;
    },

    renderKpis(logsAsc, summary) {
        const weightEl = document.getElementById("kpi-weight");
        const diffEl = document.getElementById("kpi-weight-diff");
        const heightEl = document.getElementById("kpi-height");
        const idealEl = document.getElementById("kpi-ideal-weight");
        const bmiEl = document.getElementById("kpi-bmi");
        const bmiStatusEl = document.getElementById("kpi-bmi-status");
        const countEl = document.getElementById("kpi-count");
        const lastDateEl = document.getElementById("kpi-last-date");

        countEl.textContent = logsAsc.length;

        if (!logsAsc.length) {
            weightEl.textContent = "--";
            diffEl.textContent = "O'zgarish: --";
            heightEl.textContent = "--";
            if (idealEl) idealEl.textContent = "Ideal oraliq: --";
            bmiEl.textContent = "--";
            bmiStatusEl.textContent = "--";
            lastDateEl.textContent = "Oxirgi sana: --";
            this.updateBmiGauge(null);
            return;
        }

        const latest = logsAsc[logsAsc.length - 1];
        weightEl.textContent = `${latest.weight_kg} kg`;
        heightEl.textContent = `${latest.height_cm} sm`;
        if (idealEl) {
            idealEl.textContent = `Ideal: ${this.getIdealWeightRange(latest.height_cm)}`;
        }
        bmiEl.textContent = latest.bmi;
        bmiStatusEl.innerHTML = `<span class="bmi-pill ${this.getBmiBadgeClass(latest.bmi)}">${this.getBmiCategory(latest.bmi)}</span>`;
        lastDateEl.textContent = `Oxirgi sana: ${latest.recorded_date}`;
        this.updateBmiGauge(latest);

        if (logsAsc.length >= 2) {
            const prev = logsAsc[logsAsc.length - 2];
            const diff = +(latest.weight_kg - prev.weight_kg).toFixed(2);
            const sign = diff > 0 ? "+" : "";
            diffEl.textContent = `O'zgarish: ${sign}${diff} kg`;
        } else if (summary && summary.weight_diff !== null && summary.weight_diff !== undefined) {
            const sign = summary.weight_diff > 0 ? "+" : "";
            diffEl.textContent = `O'zgarish: ${sign}${summary.weight_diff} kg`;
        } else {
            diffEl.textContent = "O'zgarish: --";
        }
    },

    renderTable(logsDesc, onEdit, onDelete) {
        const tbody = document.getElementById("metrics-tbody");
        if (!logsDesc.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="empty-state">Tanlangan davrda yozuvlar topilmadi.</td></tr>`;
            return;
        }

        tbody.innerHTML = logsDesc
            .map((item) => {
                const badgeCls = this.getBmiBadgeClass(item.bmi);
                const label = this.getBmiCategory(item.bmi);
                return `
                    <tr>
                        <td><strong>${item.recorded_date}</strong></td>
                        <td>${item.weight_kg} kg</td>
                        <td>${item.height_cm} sm</td>
                        <td><strong>${item.bmi}</strong></td>
                        <td><span class="bmi-pill ${badgeCls}">${label}</span></td>
                        <td class="table-actions">
                            <button type="button" class="btn btn-outline btn-xs edit-row-btn" data-date="${item.recorded_date}">
                                Tahrirlash
                            </button>
                            <button type="button" class="btn btn-danger delete-row-btn" data-date="${item.recorded_date}">
                                O'chirish
                            </button>
                        </td>
                    </tr>
                `;
            })
            .join("");

        tbody.querySelectorAll(".edit-row-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const found = logsDesc.find((x) => x.recorded_date === btn.dataset.date);
                if (found && onEdit) onEdit(found);
            });
        });

        tbody.querySelectorAll(".delete-row-btn").forEach((btn) => {
            btn.addEventListener("click", () => onDelete(btn.dataset.date));
        });
    },
};
