// views/sleep.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'SleepView',
    setup() {
        const { ref, computed, onMounted, nextTick } = Vue;

        const period = ref('month'); // 'week' | 'month' | 'quarter' | 'year'
        const loading = ref(false);
        const errorMsg = ref('');
        const wellness = ref([]);

        const sleepCanvas = ref(null);
        const hrCanvas = ref(null);
        let sleepChart = null;
        let hrChart = null;

        const periodOptions = [
            { value: 'week', label: '7H', days: 7 },
            { value: 'month', label: '30H', days: 30 },
            { value: 'quarter', label: '90H', days: 90 },
            { value: 'year', label: '1T', days: 365 },
        ];

        const activeDays = computed(() => {
            const found = periodOptions.find((p) => p.value === period.value);
            return found ? found.days : 30;
        });

        const getLatestValid = (field) => {
            for (let i = wellness.value.length - 1; i >= 0; i--) {
                if (wellness.value[i][field] != null) return wellness.value[i][field];
            }
            return null;
        };

        const avgSleepSec = computed(() => {
            const list = wellness.value.filter((w) => w.sleep_sec > 0);
            if (!list.length) return null;
            return list.reduce((acc, w) => acc + w.sleep_sec, 0) / list.length;
        });

        const avgRhr = computed(() => {
            const list = wellness.value.filter((w) => w.resting_hr > 0);
            if (!list.length) return '-';
            return Math.round(list.reduce((acc, w) => acc + w.resting_hr, 0) / list.length) + ' bpm';
        });

        const latestWeight = computed(() => {
            const val = getLatestValid('weight_kg');
            return val != null ? Number(val).toFixed(1) + ' kg' : '-';
        });

        const avgSleepScore = computed(() => {
            const list = wellness.value.map((w) => Number(w.sleep_score)).filter((v) => !Number.isNaN(v) && v > 0);
            if (!list.length) return '-';
            return Math.round(list.reduce((a, b) => a + b, 0) / list.length);
        });

        const avgSteps = computed(() => {
            const list = wellness.value.map((w) => Number(w.steps)).filter((v) => !Number.isNaN(v) && v > 0);
            if (!list.length) return '-';
            return Math.round(list.reduce((a, b) => a + b, 0) / list.length).toLocaleString('id-ID');
        });

        const latestVo2Max = computed(() => {
            const val = getLatestValid('vo2max');
            return val != null ? Number(val).toFixed(1) : '-';
        });

        const recentRows = computed(() => [...wellness.value].reverse().slice(0, 14));

        const formatSleep = (sec) => {
            if (!sec || sec <= 0) return '-';
            const h = Math.floor(sec / 3600);
            const m = Math.round((sec % 3600) / 60);
            return `${h}j ${m}m`;
        };

        const formatDate = (iso) => {
            if (!iso) return '-';
            return new Date(iso).toLocaleDateString('id-ID', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
            });
        };

        const getOldestDate = (d) => {
            const date = new Date();
            date.setDate(date.getDate() - d);
            return date.toISOString().slice(0, 10);
        };

        const renderCharts = async () => {
            await nextTick();
            if (!wellness.value.length) return;

            const labels = wellness.value.map((w) => w.date.slice(5));

            // 1. Grafik Durasi Tidur (Jam)
            if (sleepCanvas.value) {
                if (sleepChart) sleepChart.destroy();
                const sleepHours = wellness.value.map((w) =>
                    w.sleep_sec ? Number((w.sleep_sec / 3600).toFixed(2)) : null
                );

                sleepChart = new Chart(sleepCanvas.value, {
                    type: 'bar',
                    data: {
                        labels,
                        datasets: [
                            {
                                label: 'Tidur (jam)',
                                data: sleepHours,
                                backgroundColor: sleepHours.map((h) =>
                                    h == null ? 'transparent' : (h >= 7 ? 'rgba(14, 165, 233, 0.7)' : 'rgba(245, 158, 11, 0.65)')
                                ),
                                borderRadius: 6,
                            },
                        ],
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { labels: { color: '#0c4a6e', boxWidth: 12, font: { size: 11 } } },
                        },
                        scales: {
                            x: {
                                ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 10 },
                                grid: { display: false },
                            },
                            y: {
                                beginAtZero: true,
                                suggestedMax: 9,
                                ticks: { color: '#64748b', font: { size: 10 } },
                                grid: { color: 'rgba(14, 165, 233, 0.1)' },
                            },
                        },
                    },
                });
            }

            // 2. Grafik Resting HR vs HRV
            if (hrCanvas.value) {
                if (hrChart) hrChart.destroy();

                hrChart = new Chart(hrCanvas.value, {
                    type: 'line',
                    data: {
                        labels,
                        datasets: [
                            {
                                label: 'Resting HR (bpm)',
                                data: wellness.value.map((w) => w.resting_hr),
                                borderColor: '#f43f5e',
                                borderWidth: 2,
                                tension: 0.3,
                                pointRadius: activeDays.value > 60 ? 0 : 2,
                                spanGaps: true,
                                yAxisID: 'y',
                            },
                            {
                                label: 'HRV (ms)',
                                data: wellness.value.map((w) => w.hrv),
                                borderColor: '#0284c7',
                                borderWidth: 2,
                                tension: 0.3,
                                pointRadius: activeDays.value > 60 ? 0 : 2,
                                spanGaps: true,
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
                                ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 10 },
                                grid: { color: 'rgba(14, 165, 233, 0.08)' },
                            },
                            y: {
                                position: 'left',
                                ticks: { color: '#f43f5e', font: { size: 10 } },
                                grid: { color: 'rgba(14, 165, 233, 0.1)' },
                            },
                            y1: {
                                position: 'right',
                                ticks: { color: '#0284c7', font: { size: 10 } },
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

            const { data, error } = await sb
                .from('wellness')
                .select('date, resting_hr, hrv, weight_kg, sleep_sec, steps, sleep_score, sleep_quality, vo2max')
                .gte('date', oldest)
                .order('date', { ascending: true });

            if (error) {
                errorMsg.value = error.message;
            }

            wellness.value = data || [];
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
            avgSleepSec,
            avgRhr,
            latestWeight,
            avgSleepScore,
            avgSteps,
            latestVo2Max,
            recentRows,
            sleepCanvas,
            hrCanvas,
            formatSleep,
            formatDate,
            setPeriod,
            loadData,
        };
    },
    template: `
        <div class="space-y-4">
            <!-- Bar Filter Periode -->
            <section class="card-ocean rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div class="grid grid-cols-4 gap-1 bg-sky-100/70 p-1 rounded-xl">
                    <button
                        v-for="opt in periodOptions"
                        :key="opt.value"
                        @click="setPeriod(opt.value)"
                        class="text-xs font-semibold py-1.5 px-2.5 rounded-lg transition"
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
            <section class="grid grid-cols-2 md:grid-cols-3 gap-3 tabular-nums">
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Rata-rata Tidur</p>
                    <p class="text-2xl font-bold mt-1 text-sky-600">{{ formatSleep(avgSleepSec) }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg Sleep Score</p>
                    <p class="text-2xl font-bold mt-1 text-indigo-600">{{ avgSleepScore }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg Resting HR</p>
                    <p class="text-2xl font-bold mt-1 text-rose-500">{{ avgRhr }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg Steps / Hari</p>
                    <p class="text-2xl font-bold mt-1 text-sky-600">{{ avgSteps }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Berat Terakhir</p>
                    <p class="text-2xl font-bold mt-1 text-sky-900">{{ latestWeight }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">VO2 Max Terbaru</p>
                    <p class="text-2xl font-bold mt-1 text-emerald-600">{{ latestVo2Max }}</p>
                </div>
            </section>

            <!-- Grafik Durasi Tidur -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Durasi Tidur Harian</h2>
                    <span class="text-[11px] text-slate-500">Biru ≥ 7j • Kuning &lt; 7j</span>
                </div>
                <div class="relative h-52">
                    <canvas v-if="wellness.length" ref="sleepCanvas"></canvas>
                    <div v-else class="h-full flex items-center justify-center text-xs text-slate-400">
                        Belum ada data tidur.
                    </div>
                </div>
            </section>

            <!-- Grafik Resting HR vs HRV -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Tren Resting HR vs HRV</h2>
                    <span class="text-[11px] text-slate-500">{{ wellness.length }} hari</span>
                </div>
                <div class="relative h-52">
                    <canvas v-if="wellness.length" ref="hrCanvas"></canvas>
                    <div v-else class="h-full flex items-center justify-center text-xs text-slate-400">
                        Belum ada data wellness.
                    </div>
                </div>
            </section>

            <!-- Log Harian Terbaru -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Riwayat Harian</h2>
                    <span class="text-[11px] text-slate-500">14 hari terakhir</span>
                </div>

                <div v-if="recentRows.length" class="divide-y divide-sky-100/80 text-xs tabular-nums">
                    <div
                        v-for="w in recentRows"
                        :key="w.date"
                        class="py-2.5 flex items-center justify-between gap-2"
                    >
                        <span class="font-semibold text-sky-950 w-24 shrink-0">{{ formatDate(w.date) }}</span>
                        <span class="text-sky-700 font-medium">{{ formatSleep(w.sleep_sec) }}</span>
                        <span class="text-rose-500 font-medium">{{ w.resting_hr ? w.resting_hr + ' bpm' : '-' }}</span>
                        <span class="text-sky-600 font-medium">{{ w.hrv ? Math.round(w.hrv) + ' ms' : '-' }}</span>
                        <span class="text-slate-500 text-right w-14 shrink-0">{{ w.weight_kg ? Number(w.weight_kg).toFixed(1) + ' kg' : '-' }}</span>
                    </div>
                </div>

                <p v-else class="py-6 text-center text-xs text-slate-400">
                    Belum ada data recovery.
                </p>
            </section>
        </div>
    `
};
