// views/dashboard.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'DashboardView',
    setup() {
        const { ref, computed, onMounted, nextTick } = Vue;

        const days = ref(30);
        const loading = ref(false);
        const errorMsg = ref('');
        const wellness = ref([]);
        const activities = ref([]);
        const dailyLogs = ref([]);
        const chartCanvas = ref(null);
        let chartInstance = null;

        const latest = computed(() => wellness.value[wellness.value.length - 1] || {});

        const tsbClass = computed(() => {
            const v = latest.value.tsb;
            if (v == null) return 'text-sky-900';
            if (v > 0) return 'text-emerald-600';
            if (v < -10) return 'text-rose-500';
            return 'text-amber-500';
        });

        const totalKm = computed(() =>
            activities.value
                .filter((a) => (a.type || '').toLowerCase().includes('run'))
                .reduce((acc, a) => acc + (a.distance_km || 0), 0)
                .toFixed(1)
        );

        const totalCigs = computed(() =>
            dailyLogs.value.reduce((acc, l) => acc + (l.cigarettes || 0), 0)
        );

        const getOldestDate = (d) => {
            const date = new Date();
            date.setDate(date.getDate() - d);
            return date.toISOString().slice(0, 10);
        };

        const renderChart = async () => {
            await nextTick();
            if (!chartCanvas.value || !wellness.value.length) return;
            if (chartInstance) chartInstance.destroy();

            const labels = wellness.value.map((w) => w.date.slice(5));
            const logMap = Object.fromEntries(dailyLogs.value.map((l) => [l.date, l.cigarettes]));
            const cigData = wellness.value.map((w) => logMap[w.date] ?? null);

            chartInstance = new Chart(chartCanvas.value, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        { label: 'CTL', data: wellness.value.map((w) => w.ctl), borderColor: '#0284c7', tension: 0.3, pointRadius: 2, yAxisID: 'y' },
                        { label: 'ATL', data: wellness.value.map((w) => w.atl), borderColor: '#f43f5e', tension: 0.3, pointRadius: 2, yAxisID: 'y' },
                        { label: 'TSB', data: wellness.value.map((w) => w.tsb), borderColor: '#10b981', tension: 0.3, pointRadius: 2, yAxisID: 'y' },
                        { label: 'Rokok', data: cigData, type: 'bar', backgroundColor: 'rgba(245, 158, 11, 0.35)', borderRadius: 4, yAxisID: 'y1' },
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
                        x: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: 'rgba(14, 165, 233, 0.1)' } },
                        y: { position: 'left', ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: 'rgba(14, 165, 233, 0.1)' } },
                        y1: { position: 'right', beginAtZero: true, ticks: { color: '#d97706', font: { size: 10 } }, grid: { drawOnChartArea: false } },
                    },
                },
            });
        };

        const loadData = async () => {
            loading.value = true;
            errorMsg.value = '';
            const oldest = getOldestDate(days.value);

            const [wRes, aRes, lRes] = await Promise.all([
                sb.from('wellness').select('*').gte('date', oldest).order('date', { ascending: true }),
                sb.from('activities').select('*').gte('date', oldest).order('date', { ascending: false }),
                sb.from('daily_logs').select('*').gte('date', oldest).order('date', { ascending: true }),
            ]);

            if (wRes.error || aRes.error || lRes.error) {
                errorMsg.value = (wRes.error || aRes.error || lRes.error).message;
            }

            wellness.value = wRes.data || [];
            activities.value = aRes.data || [];
            dailyLogs.value = lRes.data || [];
            loading.value = false;
            await renderChart();
        };

        onMounted(loadData);

        return { days, loading, errorMsg, wellness, activities, latest, tsbClass, totalKm, totalCigs, chartCanvas, loadData };
    },
    template: `
        <div class="space-y-4">
            <!-- Filter Bar -->
            <section class="flex items-center justify-between gap-2">
                <p class="text-xs text-slate-600">
                    {{ loading ? 'Memuat data...' : (errorMsg ? 'Error: ' + errorMsg : (wellness.length ? days + ' hari terakhir' : 'Belum ada data di Supabase')) }}
                </p>
                <div class="flex items-center gap-2">
                    <select v-model.number="days" @change="loadData" class="bg-white border border-sky-200 rounded-lg px-2.5 py-1.5 text-xs text-sky-900">
                        <option :value="14">14 Hr</option>
                        <option :value="30">30 Hr</option>
                        <option :value="90">90 Hr</option>
                        <option :value="365">1 Thn</option>
                    </select>
                    <button @click="loadData" class="btn-ocean text-xs font-medium px-3 py-1.5 rounded-lg shadow-sm">
                        Refresh
                    </button>
                </div>
            </section>

            <!-- KPI Cards -->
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

            <!-- Mini Summary -->
            <section class="grid grid-cols-2 gap-3">
                <div class="card-ocean rounded-xl px-4 py-3 flex items-center justify-between">
                    <span class="text-xs text-slate-500">Jarak Lari</span>
                    <span class="text-sm font-bold tabular-nums text-sky-900">{{ totalKm }} km</span>
                </div>
                <div class="card-ocean rounded-xl px-4 py-3 flex items-center justify-between">
                    <span class="text-xs text-slate-500">Total Rokok</span>
                    <span class="text-sm font-bold tabular-nums text-amber-600">{{ totalCigs }} btg</span>
                </div>
            </section>

            <!-- Grafik -->
            <section class="card-ocean rounded-2xl p-4">
                <h2 class="text-sm font-semibold text-sky-950 mb-3">Tren CTL / ATL / TSB &amp; Rokok</h2>
                <div class="relative h-60">
                    <canvas v-if="wellness.length" ref="chartCanvas"></canvas>
                    <div v-else class="h-full flex items-center justify-center text-xs text-slate-400">
                        Menunggu sinkronisasi data dari Intervals.icu...
                    </div>
                </div>
            </section>
        </div>
    `
};
