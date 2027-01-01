// views/dashboard.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'DashboardView',
    setup() {
        const { ref, computed, onMounted, nextTick } = Vue;

        const period = ref('month'); // 'week' | 'month' | 'quarter' | 'year'
        const selectedType = ref('run'); // 'run' | 'all' | specific type

        const loading = ref(false);
        const errorMsg = ref('');
        const wellness = ref([]);
        const activities = ref([]);
        const chartCanvas = ref(null);
        let chartInstance = null;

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

        // Daftar tipe latihan unik dari data yang ada
        const availableTypes = computed(() => {
            const types = new Set(
                activities.value
                    .map((a) => a.type)
                    .filter((t) => t && !t.toLowerCase().includes('run'))
            );
            return Array.from(types).sort();
        });

        // Filter aktivitas sesuai dropdown tipe
        const filteredActivities = computed(() => {
            if (selectedType.value === 'all') return activities.value;
            if (selectedType.value === 'run') {
                return activities.value.filter((a) => (a.type || '').toLowerCase().includes('run'));
            }
            return activities.value.filter((a) => a.type === selectedType.value);
        });

        const latest = computed(() => wellness.value[wellness.value.length - 1] || {});

        const tsbClass = computed(() => {
            const v = latest.value.tsb;
            if (v == null) return 'text-sky-900';
            if (v > 0) return 'text-emerald-600';
            if (v < -10) return 'text-rose-500';
            return 'text-amber-500';
        });

        // Ringkasan Volume Lari / Aktivitas Terfilter
        const totalKm = computed(() =>
            filteredActivities.value
                .reduce((acc, a) => acc + (a.distance_km || 0), 0)
                .toFixed(1)
        );

        const totalSessions = computed(() => filteredActivities.value.length);

        const totalDurationLabel = computed(() => {
            const totalMin = Math.round(
                filteredActivities.value.reduce((acc, a) => acc + (a.duration_min || 0), 0)
            );
            const h = Math.floor(totalMin / 60);
            const m = totalMin % 60;
            return h > 0 ? `${h}j ${m}m` : `${m}m`;
        });

        const totalLoad = computed(() =>
            Math.round(filteredActivities.value.reduce((acc, a) => acc + (a.load || 0), 0))
        );

        const avgHr = computed(() => {
            const list = filteredActivities.value.filter((a) => a.avg_hr);
            if (!list.length) return '-';
            const sum = list.reduce((acc, a) => acc + a.avg_hr, 0);
            return Math.round(sum / list.length) + ' bpm';
        });

        const totalElevation = computed(() =>
            Math.round(
                filteredActivities.value.reduce((acc, a) => acc + (a.elevation_gain_m || 0), 0)
            )
        );

        const recentActivities = computed(() => filteredActivities.value.slice(0, 8));

        const getOldestDate = (d) => {
            const date = new Date();
            date.setDate(date.getDate() - d);
            return date.toISOString().slice(0, 10);
        };

        const formatDate = (iso) => {
            if (!iso) return '-';
            const d = new Date(iso);
            return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
        };

        const renderChart = async () => {
            await nextTick();
            if (!chartCanvas.value || !wellness.value.length) return;
            if (chartInstance) chartInstance.destroy();

            const labels = wellness.value.map((w) => w.date.slice(5));

            chartInstance = new Chart(chartCanvas.value, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'CTL',
                            data: wellness.value.map((w) => w.ctl),
                            borderColor: '#0284c7',
                            backgroundColor: 'rgba(2, 132, 199, 0.08)',
                            borderWidth: 2,
                            tension: 0.3,
                            pointRadius: activeDays.value > 60 ? 0 : 2,
                            fill: false,
                        },
                        {
                            label: 'ATL',
                            data: wellness.value.map((w) => w.atl),
                            borderColor: '#f43f5e',
                            borderWidth: 2,
                            tension: 0.3,
                            pointRadius: activeDays.value > 60 ? 0 : 2,
                            fill: false,
                        },
                        {
                            label: 'TSB',
                            data: wellness.value.map((w) => w.tsb),
                            borderColor: '#10b981',
                            borderWidth: 2,
                            tension: 0.3,
                            pointRadius: activeDays.value > 60 ? 0 : 2,
                            fill: false,
                        },
                    ],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: {
                            labels: { color: '#0c4a6e', boxWidth: 12, font: { size: 11 } },
                        },
                    },
                    scales: {
                        x: {
                            ticks: {
                                color: '#64748b',
                                font: { size: 10 },
                                maxTicksLimit: 10,
                            },
                            grid: { color: 'rgba(14, 165, 233, 0.08)' },
                        },
                        y: {
                            ticks: { color: '#64748b', font: { size: 10 } },
                            grid: { color: 'rgba(14, 165, 233, 0.1)' },
                        },
                    },
                },
            });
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
                sb.from('wellness').select('*').gte('date', oldest).order('date', { ascending: true }),
                sb.from('activities').select('*').gte('date', oldest).order('date', { ascending: false }),
            ]);

            if (wRes.error || aRes.error) {
                errorMsg.value = (wRes.error || aRes.error).message;
            }

            wellness.value = wRes.data || [];
            activities.value = aRes.data || [];
            loading.value = false;
            await renderChart();
        };

        onMounted(loadData);

        return {
            period,
            periodOptions,
            selectedType,
            availableTypes,
            loading,
            errorMsg,
            wellness,
            latest,
            tsbClass,
            totalKm,
            totalSessions,
            totalDurationLabel,
            totalLoad,
            avgHr,
            totalElevation,
            recentActivities,
            chartCanvas,
            setPeriod,
            loadData,
            formatDate,
        };
    },
    template: `
        <div class="space-y-4">
            <!-- Bar Filter: Periode & Tipe Latihan -->
            <section class="card-ocean rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <!-- Toggle Minggu / Bulan / 3 Bln / Tahun -->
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

                <!-- Dropdown Tipe + Refresh -->
                <div class="flex items-center gap-2">
                    <select
                        v-model="selectedType"
                        class="flex-1 sm:flex-none bg-white border border-sky-200 rounded-xl px-3 py-1.5 text-xs font-medium text-sky-900"
                    >
                        <option value="run">Lari (Run)</option>
                        <option value="all">Semua Aktivitas</option>
                        <option v-for="t in availableTypes" :key="t" :value="t">{{ t }}</option>
                    </select>

                    <button
                        @click="loadData"
                        :disabled="loading"
                        class="btn-ocean text-xs font-semibold px-3.5 py-1.5 rounded-xl shadow-sm disabled:opacity-60"
                    >
                        {{ loading ? '...' : 'Refresh' }}
                    </button>
                </div>
            </section>

            <p v-if="errorMsg" class="text-xs text-rose-600 px-1">Error: {{ errorMsg }}</p>

            <!-- KPI Readiness (Global dari Wellness) -->
            <section class="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Fitness (CTL)</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums text-sky-600">{{ latest.ctl ?? '-' }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Fatigue (ATL)</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums text-rose-500">{{ latest.atl ?? '-' }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Form (TSB)</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums" :class="tsbClass">{{ latest.tsb ?? '-' }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Resting HR</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums text-sky-900">{{ latest.resting_hr ? latest.resting_hr + ' bpm' : '-' }}</p>
                </div>
            </section>

            <!-- Ringkasan Latihan Terfilter -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">
                        Ringkasan {{ selectedType === 'run' ? 'Lari' : (selectedType === 'all' ? 'Semua Latihan' : selectedType) }}
                    </h2>
                    <span class="text-[11px] font-medium text-sky-600">{{ totalSessions }} sesi</span>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                    <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                        <p class="text-[10px] uppercase tracking-wider text-slate-500">Total Jarak</p>
                        <p class="text-lg font-bold text-sky-900 mt-0.5">{{ totalKm }} km</p>
                    </div>
                    <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                        <p class="text-[10px] uppercase tracking-wider text-slate-500">Durasi</p>
                        <p class="text-lg font-bold text-sky-900 mt-0.5">{{ totalDurationLabel }}</p>
                    </div>
                    <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                        <p class="text-[10px] uppercase tracking-wider text-slate-500">Total Load</p>
                        <p class="text-lg font-bold text-sky-600 mt-0.5">{{ totalLoad }}</p>
                    </div>
                    <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                        <p class="text-[10px] uppercase tracking-wider text-slate-500">Avg HR / EG</p>
                        <p class="text-sm font-bold text-sky-900 mt-1">{{ avgHr }}</p>
                        <p class="text-[10px] text-slate-500">+{{ totalElevation }} m</p>
                    </div>
                </div>
            </section>

            <!-- Grafik Tren Kebugaran -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Tren CTL / ATL / TSB</h2>
                    <span class="text-[11px] text-slate-500">{{ wellness.length }} hari</span>
                </div>
                <div class="relative h-56">
                    <canvas v-if="wellness.length" ref="chartCanvas"></canvas>
                    <div v-else class="h-full flex items-center justify-center text-xs text-slate-400">
                        Belum ada data wellness.
                    </div>
                </div>
            </section>

            <!-- Sesi Terbaru -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Sesi Terbaru</h2>
                    <router-link to="/activities" class="text-[11px] font-semibold text-sky-600 hover:text-sky-800">
                       Lihat semua →
                    </router-link>
                </div>

                <div v-if="recentActivities.length" class="divide-y divide-sky-100/80">
                    <router-link
                        v-for="a in recentActivities"
                        :key="a.id"
                        :to="'/activity/' + a.id"
                        class="py-3 flex items-center justify-between gap-3"
                    >
                        <div class="min-w-0">
                            <p class="text-sm font-semibold text-sky-950 truncate">{{ a.name || a.type }}</p>
                            <p class="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                {{ formatDate(a.date) }}
                                <span v-if="a.type"> • {{ a.type }}</span>
                                <span v-if="a.avg_hr"> • {{ a.avg_hr }} bpm</span>
                                <span v-if="a.cadence"> • {{ Math.round(a.cadence * 2) }} spm</span>
                            </p>
                        </div>

                        <div class="text-right shrink-0 tabular-nums">
                            <p class="text-sm font-bold text-sky-700">{{ a.distance_km ?? '-' }} km</p>
                            <p class="text-[11px] text-slate-500">
                                {{ a.avg_pace || '-' }}
                                <span v-if="a.load != null" class="text-sky-600 font-medium"> • L{{ a.load }}</span>
                            </p>
                        </div>
                    </router-link>
                </div>

                <p v-else class="py-6 text-center text-xs text-slate-400">
                    Belum ada aktivitas untuk filter ini.
                </p>
            </section>
        </div>
    `
};
