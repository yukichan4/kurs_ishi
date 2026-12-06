const MetricsChart = {
    instance: null,

    updateChart(logsAsc) {
        const canvas = document.getElementById("metrics-chart");
        if (!canvas || typeof Chart === "undefined") return;

        const labels = logsAsc.map((item) => item.recorded_date);
        const weights = logsAsc.map((item) => item.weight_kg);
        const bmis = logsAsc.map((item) => item.bmi);

        if (this.instance) {
            this.instance.data.labels = labels;
            this.instance.data.datasets[0].data = weights;
            this.instance.data.datasets[1].data = bmis;
            this.instance.update();
            return;
        }

        const ctx = canvas.getContext("2d");
        const weightGrad = ctx.createLinearGradient(0, 0, 0, 280);
        weightGrad.addColorStop(0, "rgba(15, 118, 110, 0.24)");
        weightGrad.addColorStop(1, "rgba(15, 118, 110, 0.0)");

        this.instance = new Chart(ctx, {
            type: "line",
            data: {
                labels,
                datasets: [
                    {
                        label: "Vazn (kg)",
                        data: weights,
                        borderColor: "#0f766e",
                        backgroundColor: weightGrad,
                        fill: true,
                        borderWidth: 2.5,
                        pointRadius: 4,
                        pointHoverRadius: 6,
                        pointBackgroundColor: "#0f766e",
                        tension: 0.3,
                        yAxisID: "y",
                    },
                    {
                        label: "BMI",
                        data: bmis,
                        borderColor: "#2563eb",
                        backgroundColor: "rgba(37, 99, 235, 0.12)",
                        borderWidth: 2,
                        borderDash: [5, 4],
                        pointRadius: 3.5,
                        pointHoverRadius: 5.5,
                        pointBackgroundColor: "#2563eb",
                        tension: 0.3,
                        yAxisID: "y1",
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                plugins: {
                    legend: {
                        position: "top",
                        align: "end",
                        labels: {
                            usePointStyle: true,
                            boxWidth: 8,
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { display: false },
                    },
                    y: {
                        type: "linear",
                        position: "left",
                        title: { display: true, text: "Vazn (kg)" },
                        grid: { color: "rgba(148, 163, 184, 0.16)" },
                    },
                    y1: {
                        type: "linear",
                        position: "right",
                        grid: { drawOnChartArea: false },
                        title: { display: true, text: "BMI" },
                    },
                },
            },
        });
    },
};
