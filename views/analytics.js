// views/analytics.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'AnalyticsView',
    setup() {
        const { ref, computed, onMounted, nextTick } = Vue;

        const period = ref('quarter'); // default 90H agar tren mingguan lebih kelihatan
        const loading = ref(false);
        const errorMsg = ref('');
        const wellness = ref([]);
        const activities = ref([]);

        const acwrCanvas = ref(null);
        const weeklyCanvas = ref(null);
        const efficiencyCanvas = ref(null);
        let acwrChart = null;
        let weeklyChart = null;
        let efficiencyChart = null;

        const periodOptions = [
            { value: 'month', label: '30H', days: 30 },
            { value: 'quarter', label: '90H', days: 90 },
            { value: 'year', label: '1T', days: 365 },
        ];

        const activeDays = computed(() => {
            const found = periodOptions.find((p) => p.value === period.value);
            return found ? found.days : 90;
        });

        const getOldestDate = (d) => {
            const date = new Date();
            date.setDate(date.getDate() - d);
            return date.toISOString().slice(0, 10);
        };

        // Helper: konversi "6:15 /km" ke menit desimal (6.25)
        const parsePaceMin = (paceStr) => {
            if (!paceStr) return null;
            const clean = paceStr.replace('/km', '').trim();
            const parts = clean.split(':');
            if (parts.length !== 2) return null;
            const mins = Number(parts[0]);
            const secs = Number(parts[1]);
            if (Number.isNaN(mins) || Number.isNaN(secs)) return null;
            return Number((mins + secs / 60).toFixed(2));
        };

        // Helper: format menit desimal ke "6:15"
        const formatPaceFromMin = (val) => {
            if (val == null || Number.isNaN(val)) return '-';
            const mins = Math.floor(val);
            const secs = Math.round((val - mins) * 60);
            return secs === 60 ? `${mins + 1}:00` : `${mins}:${String(secs).padStart(2, '0')}`;
        };

        // Helper: dapatkan tanggal Senin dari suatu tanggal
        const getMondayKey = (iso) => {
            const d = new Date(iso);
            const day = d.getDay(); // 0=Min, 1=Sen, ...
            const diff = day === 0 ? -6 : 1 - day;
            d.setDate(d.getDate() + diff);
            return d.toISOString().slice(0, 10);
        };

        // Filter khusus lari
        const runActivities = computed(() =>
            activities.value.filter((a) => (a.type || '').toLowerCase().includes('run'))
        );

        // ACWR harian
        const acwrSeries = computed(() =>
            wellness.value.map((w) => {
                const ratio = w.ctl && w.ctl > 0 && w.atl != null ? Number((w.atl / w.ctl).toFixed(2)) : null;
                return { date: w.date, ratio, ctl: w.ctl, atl: w.atl };
            })
        );

        const latestAcwr = computed(() => {
            for (let i = acwrSeries.value.length - 1; i >= 0; i--) {
                if (acwrSeries.value[i].ratio != null) return acwrSeries.value[i].ratio;
            }
            return null;
        });

        const acwrStatus = computed(() => {
            const r = latestAcwr.value;
            if (r == null) return { label: '-', color: 'text-slate-500', badge: 'bg-slate-100 text-slate-600' };
            if (r < 0.8) return { label: 'Recovery / Ringan', color: 'text-sky-600', badge: 'bg-sky-100 text-sky-700' };
            if (r <= 1.3) return { label: 'Zona Optimal', color: 'text-emerald-600', badge: 'bg-emerald-100 text-emerald-700' };
            if (r <= 1.5) return { label: 'Waspada Lonjakan', color: 'text-amber-600', badge: 'bg-amber-100 text-amber-700' };
            return { label: 'Risiko Tinggi', color: 'text-rose-600', badge: 'bg-rose-100 text-rose-700' };
        });

        // Agregasi mingguan (Senin–Minggu) untuk lari
        const weeklyStats = computed(() => {
            const map = {};
            runActivities.value.forEach((a) => {
                if (!a.date) return;
                const key = getMondayKey(a.date);
                if (!map[key]) {
                    map[key] = { week: key, km: 0, load: 0, sessions: 0 };
                }
                map[key].km += a.distance_km || 0;
                map[key].load += a.load || 0;
                map[key].sessions += 1;
            });
            return Object.values(map)
                .sort((a, b) => a.week.localeCompare(b.week))
                .map((w) => ({
                    ...w,
                    km: Number(w.km.toFixed(1)),
                    load: Math.round(w.load),
                }));
        });

        const avgWeeklyKm = computed(() => {
            if (!weeklyStats.value.length) return '0.0';
            const sum = weeklyStats.value.reduce((acc, w) => acc + w.km, 0);
            return (sum / weeklyStats.value.length).toFixed(1);
        });

        const peakWeeklyKm = computed(() => {
            if (!weeklyStats.value.length) return '0.0';
            return Math.max(...weeklyStats.value.map((w) => w.km)).toFixed(1);
        });

        // Data efisiensi lari (urut kronologis)
        const efficiencyRuns = computed(() =>
            [...runActivities.value]
                .sort((a, b) => new Date(a.date) - new Date(b.date))
                .map((a) => ({
                    label: a.date ? a.date.slice(5, 10) : '',
                    paceMin: parsePaceMin(a.avg_pace),
                    avgHr: a.avg_hr || null,
                    km: a.distance_km || 0,
                }))
                .filter((r) => r.paceMin != null && r.avgHr != null && r.km >= 2)
        );

        const avgEfficiencyLabel = computed(() => {
            if (!efficiencyRuns.value.length) return '-';
            // Speed (m/min) dibagi avg HR
            const scores = efficiencyRuns.value.map((r) => (1000 / r.paceMin) / r.avgHr);
            const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
            return avg.toFixed(2);
        });

        const renderCharts = async () => {
            await nextTick();

            // 1. Grafik ACWR
            if (acwrCanvas.value && acwrSeries.value.length) {
                if (acwrChart) acwrChart.destroy();
                acwrChart = new Chart(acwrCanvas.value, {
                    type: 'line',
                    data: {
                        labels: acwrSeries.value.map((x) => x.date.slice(5)),
                        datasets: [
                            {
                                label: 'ACWR (ATL/CTL)',
                                data: acwrSeries.value.map((x) => x.ratio),
                                borderColor: '#0284c7',
                                backgroundColor: 'rgba(2, 132, 199, 0.1)',
                                borderWidth: 2,
                                tension: 0.3,
                                pointRadius: activeDays.value > 60 ? 0 : 2,
                                fill: true,
                                spanGaps: true,
                            },
                            {
                                label: 'Batas Atas Optimal (1.3)',
                                data: acwrSeries.value.map(() => 1.3),
                                borderColor: 'rgba(245, 158, 11, 0.7)',
                                borderDash: [5, 5],
                                borderWidth: 1.5,
                                pointRadius: 0,
                            },
                            {
                                label: 'Batas Bawah Optimal (0.8)',
                                data: acwrSeries.value.map(() => 0.8),
                                borderColor: 'rgba(16, 185, 129, 0.6)',
                                borderDash: [5, 5],
                                borderWidth: 1.5,
                                pointRadius: 0,
                            },
                        ],
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: 'index', intersect: false },
                        plugins: {
                            legend: { labels: { color: '#0c4a6e', boxWidth: 12, font: { size: 11 } } },
                        },
                        scales: {
                            x: {
                                ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 10 },
                                grid: { display: false },
                            },
                            y: {
                                suggestedMin: 0.4,
                                suggestedMax: 1.8,
                                ticks: { color: '#64748b', font: { size: 10 } },
                                grid: { color: 'rgba(14, 165, 233, 0.1)' },
                            },
                        },
                    },
                });
            }

            // 2. Grafik Volume & Load Mingguan
            if (weeklyCanvas.value && weeklyStats.value.length) {
                if (weeklyChart) weeklyChart.destroy();
                weeklyChart = new Chart(weeklyCanvas.value, {
                    type: 'bar',
                    data: {
                        labels: weeklyStats.value.map((w) => w.week.slice(5)),
                        datasets: [
                            {
                                label: 'Jarak (km)',
                                data: weeklyStats.value.map((w) => w.km),
                                backgroundColor: 'rgba(14, 165, 233, 0.75)',
                                borderRadius: 6,
                                yAxisID: 'y',
                            },
                            {
                                label: 'Total Load',
                                data: weeklyStats.value.map((w) => w.load),
                                type: 'line',
                                borderColor: '#f43f5e',
                                backgroundColor: '#f43f5e',
                                borderWidth: 2,
                                tension: 0.3,
                                pointRadius: 3,
                                yAxisID: 'y1',
                            },
                        ],
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: 'index', intersect: false },
                        plugins: {
                            legend: { labels: { color: '#0c4a6e', boxWidth: 12, font: { size: 11 } } },
                        },
                        scales: {
                            x: {
                                ticks: { color: '#64748b', font: { size: 10 } },
                                grid: { display: false },
                            },
                            y: {
                                position: 'left',
                                beginAtZero: true,
                                ticks: { color: '#0284c7', font: { size: 10 } },
                                grid: { color: 'rgba(14, 165, 233, 0.1)' },
                            },
                            y1: {
                                position: 'right',
                                beginAtZero: true,
                                ticks: { color: '#f43f5e', font: { size: 10 } },
                                grid: { drawOnChartArea: false },
                            },
                        },
                    },
                });
            }

            // 3. Grafik Efisiensi Aerobik (Pace vs Avg HR)
            if (efficiencyCanvas.value && efficiencyRuns.value.length) {
                if (efficiencyChart) efficiencyChart.destroy();
                efficiencyChart = new Chart(efficiencyCanvas.value, {
                    type: 'line',
                    data: {
                        labels: efficiencyRuns.value.map((r) => r.label),
                        datasets: [
                            {
                                label: 'Pace (/km)',
                                data: efficiencyRuns.value.map((r) => r.paceMin),
                                borderColor: '#0284c7',
                                borderWidth: 2,
                                tension: 0.25,
                                pointRadius: 2.5,
                                yAxisID: 'y',
                            },
                            {
                                label: 'Avg HR (bpm)',
                                data: efficiencyRuns.value.map((r) => r.avgHr),
                                borderColor: '#f43f5e',
                                borderWidth: 2,
                                tension: 0.25,
                                pointRadius: 2.5,
                                yAxisID: 'y1',
                            },
                        ],
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: 'index', intersect: false },
                        plugins: {
                            legend: { labels: { color: '#0c4a6e', boxWidth: 12, font: { size: 11 } } },
                            tooltip: {
                                callbacks: {
                                    label(ctx) {
                                        if (ctx.datasetIndex === 0) {
                                            return `Pace: ${formatPaceFromMin(ctx.parsed.y)} /km`;
                                        }
                                        return `Avg HR: ${ctx.parsed.y} bpm`;
                                    },
                                },
                            },
                        },
                        scales: {
                            x: {
                                ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 10 },
                                grid: { display: false },
                            },
                            y: {
                                position: 'left',
                                reverse: true, // Pace lebih cepat berada di atas
                                ticks: {
                                    color: '#0284c7',
                                    font: { size: 10 },
                                    callback: (val) => formatPaceFromMin(val),
                                },
                                grid: { color: 'rgba(14, 165, 233, 0.1)' },
                            },
                            y1: {
                                position: 'right',
                                ticks: { color: '#f43f5e', font: { size: 10 } },
                                grid: { drawOnChartArea: false },
                            },
                        },
                    },
                });
            }
        };

        const setPeriod = (val) => {
            if (period.value === val) return;
            period.value = val;
            loadData();
        };

        const loadData = async () => {
            loading.value = true;
            errorMsg.value = '';
            const oldest = getOldestDate(activeDays.value);

            const [wRes, aRes] = await Promise.all([
                sb.from('wellness').select('date, ctl, atl').gte('date', oldest).order('date', { ascending: true }),
                sb.from('activities').select('date, type, distance_km, load, avg_pace, avg_hr').gte('date', oldest).order('date', { ascending: true }),
            ]);

            if (wRes.error || aRes.error) {
                errorMsg.value = (wRes.error || aRes.error).message;
            }

            wellness.value = wRes.data || [];
            activities.value = aRes.data || [];
            loading.value = false;
            await renderCharts();
        };

        onMounted(loadData);

        return {
            period,
            periodOptions,
            loading,
            errorMsg,
            wellness,
            weeklyStats,
            efficiencyRuns,
            latestAcwr,
            acwrStatus,
            avgWeeklyKm,
            peakWeeklyKm,
            avgEfficiencyLabel,
            acwrCanvas,
            weeklyCanvas,
            efficiencyCanvas,
            setPeriod,
            loadData,
        };
    },
    template: `
        <div class="space-y-4">
            <!-- Bar Filter Periode -->
            <section class="card-ocean rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div class="grid grid-cols-3 gap-1 bg-sky-100/70 p-1 rounded-xl">
                    <button
                        v-for="opt in periodOptions"
                        :key="opt.value"
                        @click="setPeriod(opt.value)"
                        class="text-xs font-semibold py-1.5 px-3 rounded-lg transition"
                        :class="period === opt.value ? 'btn-ocean shadow-sm' : 'text-sky-800 hover:bg-white/60'"
                    >
                        {{ opt.label }}
                    </button>
                </div>

                <button
                    @click="loadData"
                    :disabled="loading"
                    class="btn-ocean text-xs font-semibold px-3.5 py-1.5 rounded-xl shadow-sm disabled:opacity-60"
                >
                    {{ loading ? '...' : 'Refresh' }}
                </button>
            </section>

            <p v-if="errorMsg" class="text-xs text-rose-600 px-1">Error: {{ errorMsg }}</p>

            <!-- KPI Ringkasan -->
            <section class="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">ACWR Saat Ini</p>
                    <p class="text-2xl font-bold mt-1" :class="acwrStatus.color">{{ latestAcwr ?? '-' }}</p>
                    <span class="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full" :class="acwrStatus.badge">
                        {{ acwrStatus.label }}
                    </span>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg Jarak / Minggu</p>
                    <p class="text-2xl font-bold mt-1 text-sky-600">{{ avgWeeklyKm }} <span class="text-xs font-medium text-slate-500">km</span></p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Minggu Tertinggi</p>
                    <p class="text-2xl font-bold mt-1 text-sky-900">{{ peakWeeklyKm }} <span class="text-xs font-medium text-slate-500">km</span></p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg Efisiensi (EF)</p>
                    <p class="text-2xl font-bold mt-1 text-sky-900">{{ avgEfficiencyLabel }}</p>
                    <p class="text-[10px] text-slate-400 mt-0.5">m/min per bpm</p>
                </div>
            </section>

            <!-- Grafik 1: ACWR -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Rasio Beban Akut:Kronis (ACWR)</h2>
                    <span class="text-[11px] text-slate-500">Optimal 0.8–1.3</span>
                </div>
                <div class="relative h-56">
                    <canvas v-if="wellness.length" ref="acwrCanvas"></canvas>
                    <div v-else class="h-full flex items-center justify-center text-xs text-slate-400">
                        Belum ada data wellness.
                    </div>
                </div>
            </section>

            <!-- Grafik 2: Volume & Load Mingguan -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Volume &amp; Load Mingguan (Run)</h2>
                    <span class="text-[11px] text-slate-500">{{ weeklyStats.length }} minggu</span>
                </div>
                <div class="relative h-56">
                    <canvas v-if="weeklyStats.length" ref="weeklyCanvas"></canvas>
                    <div v-else class="h-full flex items-center justify-center text-xs text-slate-400">
                        Belum ada data lari mingguan.
                    </div>
                </div>
            </section>

            <!-- Grafik 3: Efisiensi Aerobik (Pace vs HR) -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Tren Pace vs Avg HR (Run ≥ 2 km)</h2>
                    <span class="text-[11px] text-slate-500">Pace makin cepat = makin atas</span>
                </div>
                <div class="relative h-56">
                    <canvas v-if="efficiencyRuns.length" ref="efficiencyCanvas"></canvas>
                    <div v-else class="h-full flex items-center justify-center text-xs text-slate-400">
                        Belum cukup data pace &amp; HR.
                    </div>
                </div>
            </section>
        </div>
    `
};
