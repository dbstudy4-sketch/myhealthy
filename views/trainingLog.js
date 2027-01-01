// views/trainingLog.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'TrainingLogView',
    setup() {
        const { ref, computed, onMounted } = Vue;
        const { useRouter } = VueRouter;
        const router = useRouter();

        const weeksCount = ref(8); // 4 | 8 | 12 minggu
        const selectedType = ref('run'); // 'run' | 'all'
        const loading = ref(false);
        const errorMsg = ref('');
        const activities = ref([]);
        const wellness = ref([]);

        const weekOptions = [
            { value: 4, label: '4 Mgg' },
            { value: 8, label: '8 Mgg' },
            { value: 12, label: '12 Mgg' },
        ];

        const dayHeaders = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

        const toDateKey = (d) => {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        const getMonday = (date) => {
            const d = new Date(date);
            d.setHours(0, 0, 0, 0);
            const day = d.getDay(); // 0=Min, 1=Sen, ...
            const diff = day === 0 ? -6 : 1 - day;
            d.setDate(d.getDate() + diff);
            return d;
        };

        const formatShortDate = (iso) => {
            if (!iso) return '-';
            const d = new Date(iso + 'T00:00:00');
            return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
        };

        const formatDuration = (min) => {
            if (!min || min <= 0) return '-';
            const total = Math.round(min);
            const h = Math.floor(total / 60);
            const m = total % 60;
            return h > 0 ? `${h}j ${m}m` : `${m}m`;
        };

        const filteredActivities = computed(() => {
            if (selectedType.value === 'all') return activities.value;
            return activities.value.filter((a) => (a.type || '').toLowerCase().includes('run'));
        });

        // Peta RHR harian dari wellness
        const rhrMap = computed(() => {
            const map = {};
            wellness.value.forEach((w) => {
                if (w.date && w.resting_hr != null) {
                    map[w.date.slice(0, 10)] = w.resting_hr;
                }
            });
            return map;
        });

        // Peta aktivitas per tanggal (YYYY-MM-DD)
        const activityMap = computed(() => {
            const map = {};
            filteredActivities.value.forEach((a) => {
                if (!a.date) return;
                const key = a.date.slice(0, 10);
                if (!map[key]) map[key] = [];
                map[key].push(a);
            });
            return map;
        });

        // Bangun daftar baris minggu (dari minggu ini mundur ke belakang)
        const weeklyRows = computed(() => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todayKey = toDateKey(today);
            const currentMonday = getMonday(today);

            const rows = [];
            for (let i = 0; i < weeksCount.value; i++) {
                const start = new Date(currentMonday);
                start.setDate(currentMonday.getDate() - i * 7);

                const days = [];
                let totalKm = 0;
                let totalMin = 0;
                let totalLoad = 0;
                let rhrSum = 0;
                let rhrCount = 0;
                let activeDays = 0;

                for (let j = 0; j < 7; j++) {
                    const cur = new Date(start);
                    cur.setDate(start.getDate() + j);
                    const key = toDateKey(cur);
                    const dayActs = activityMap.value[key] || [];
                    const km = dayActs.reduce((acc, a) => acc + (a.distance_km || 0), 0);
                    const min = dayActs.reduce((acc, a) => acc + (a.duration_min || 0), 0);
                    const load = dayActs.reduce((acc, a) => acc + (a.load || 0), 0);

                    if (dayActs.length) {
                        activeDays += 1;
                        totalKm += km;
                        totalMin += min;
                        totalLoad += load;
                    }

                    if (rhrMap.value[key] != null) {
                        rhrSum += rhrMap.value[key];
                        rhrCount += 1;
                    }

                    days.push({
                        key,
                        dayNum: cur.getDate(),
                        isToday: key === todayKey,
                        isFuture: key > todayKey,
                        activities: dayActs,
                        km: km > 0 ? Number(km.toFixed(1)) : 0,
                        load: Math.round(load),
                        rhr: rhrMap.value[key] ?? null,
                    });
                }

                const end = new Date(start);
                end.setDate(start.getDate() + 6);

                rows.push({
                    weekStart: toDateKey(start),
                    rangeLabel: `${formatShortDate(toDateKey(start))} – ${formatShortDate(toDateKey(end))}`,
                    days,
                    activeDays,
                    totalKm: Number(totalKm.toFixed(1)),
                    totalMin,
                    totalLoad: Math.round(totalLoad),
                    avgRhr: rhrCount > 0 ? Math.round(rhrSum / rhrCount) : null,
                });
            }

            return rows;
        });

        // KPI Global dari periode yang dipilih
        const summaryTotalKm = computed(() =>
            weeklyRows.value.reduce((acc, r) => acc + r.totalKm, 0).toFixed(1)
        );

        const summaryAvgKm = computed(() =>
            (weeklyRows.value.reduce((acc, r) => acc + r.totalKm, 0) / weeksCount.value).toFixed(1)
        );

        const summaryActiveDays = computed(() =>
            weeklyRows.value.reduce((acc, r) => acc + r.activeDays, 0)
        );

        const summaryAvgRhr = computed(() => {
            const valid = weeklyRows.value.filter((r) => r.avgRhr != null);
            if (!valid.length) return '-';
            return Math.round(valid.reduce((acc, r) => acc + r.avgRhr, 0) / valid.length) + ' bpm';
        });

        // Warna intensitas sel berdasarkan Load harian
        const getCellClass = (day) => {
            if (day.isFuture) return 'bg-slate-50 border-slate-100 text-slate-300';
            if (!day.activities.length) {
                return day.isToday
                    ? 'bg-white border-sky-400 ring-1 ring-sky-200 text-slate-500'
                    : 'bg-slate-50/70 border-slate-100 text-slate-400';
            }
            if (day.load >= 100) return 'bg-sky-600 border-sky-700 text-white';
            if (day.load >= 60) return 'bg-sky-400 border-sky-500 text-white';
            if (day.load >= 30) return 'bg-sky-200 border-sky-300 text-sky-950';
            return 'bg-sky-100 border-sky-200 text-sky-900';
        };

        const openDay = (day) => {
            if (!day.activities.length) return;
            if (day.activities.length === 1) {
                router.push(`/activity/${day.activities[0].id}`);
            } else {
                router.push('/activities');
            }
        };

        const setWeeks = (val) => {
            if (weeksCount.value === val) return;
            weeksCount.value = val;
            loadData();
        };

        const loadData = async () => {
            loading.value = true;
            errorMsg.value = '';

            const oldestDate = getMonday(new Date());
            oldestDate.setDate(oldestDate.getDate() - (weeksCount.value - 1) * 7);
            const oldest = toDateKey(oldestDate);

            const [aRes, wRes] = await Promise.all([
                sb.from('activities')
                    .select('id, date, type, name, distance_km, duration_min, load')
                    .gte('date', oldest)
                    .order('date', { ascending: true }),
                sb.from('wellness')
                    .select('date, resting_hr')
                    .gte('date', oldest)
                    .order('date', { ascending: true }),
            ]);

            if (aRes.error || wRes.error) {
                errorMsg.value = (aRes.error || wRes.error).message;
            }

            activities.value = aRes.data || [];
            wellness.value = wRes.data || [];
            loading.value = false;
        };

        onMounted(loadData);

        return {
            weeksCount,
            weekOptions,
            selectedType,
            dayHeaders,
            loading,
            errorMsg,
            weeklyRows,
            summaryTotalKm,
            summaryAvgKm,
            summaryActiveDays,
            summaryAvgRhr,
            getCellClass,
            openDay,
            setWeeks,
            loadData,
            formatDuration,
        };
    },
    template: `
        <div class="space-y-4">
            <!-- Bar Filter -->
            <section class="card-ocean rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div class="grid grid-cols-3 gap-1 bg-sky-100/70 p-1 rounded-xl">
                    <button
                        v-for="opt in weekOptions"
                        :key="opt.value"
                        @click="setWeeks(opt.value)"
                        class="text-xs font-semibold py-1.5 px-3 rounded-lg transition"
                        :class="weeksCount === opt.value ? 'btn-ocean shadow-sm' : 'text-sky-800 hover:bg-white/60'"
                    >
                        {{ opt.label }}
                    </button>
                </div>

                <div class="flex items-center gap-2">
                    <select
                        v-model="selectedType"
                        class="flex-1 sm:flex-none bg-white border border-sky-200 rounded-xl px-3 py-1.5 text-xs font-medium text-sky-900"
                    >
                        <option value="run">Lari (Run)</option>
                        <option value="all">Semua Aktivitas</option>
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

            <!-- Ringkasan Periode -->
            <section class="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Total Jarak</p>
                    <p class="text-2xl font-bold mt-1 text-sky-600">{{ summaryTotalKm }} <span class="text-xs font-medium text-slate-500">km</span></p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg / Minggu</p>
                    <p class="text-2xl font-bold mt-1 text-sky-900">{{ summaryAvgKm }} <span class="text-xs font-medium text-slate-500">km</span></p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Hari Aktif</p>
                    <p class="text-2xl font-bold mt-1 text-sky-900">{{ summaryActiveDays }} <span class="text-xs font-medium text-slate-500">hari</span></p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg RHR</p>
                    <p class="text-2xl font-bold mt-1 text-rose-500">{{ summaryAvgRhr }}</p>
                </div>
            </section>

            <!-- Legenda Intensitas -->
            <div class="flex flex-wrap items-center gap-3 px-1 text-[10px] text-slate-500">
                <span class="font-semibold text-sky-900">Intensitas Load:</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-sky-100 border border-sky-200"></span> &lt;30</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-sky-200 border border-sky-300"></span> 30–59</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-sky-400 border border-sky-500"></span> 60–99</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-sky-600 border border-sky-700"></span> ≥100</span>
            </div>

            <!-- Grid Mingguan -->
            <section class="space-y-2.5">
                <div
                    v-for="row in weeklyRows"
                    :key="row.weekStart"
                    class="card-ocean rounded-2xl p-3.5"
                >
                    <div class="flex flex-col lg:flex-row lg:items-center gap-3">
                        <!-- Info Rentang Minggu (Mobile & Desktop) -->
                        <div class="flex items-center justify-between lg:w-36 lg:block shrink-0">
                            <p class="text-xs font-bold text-sky-950">{{ row.rangeLabel }}</p>
                            <p class="text-[10px] text-slate-500 tabular-nums mt-0.5">
                                {{ row.activeDays }} hari aktif
                            </p>
                        </div>

                        <!-- 7 Kolom Hari (Senin - Minggu) -->
                        <div class="grid grid-cols-7 gap-1.5 flex-1">
                            <div
                                v-for="(day, idx) in row.days"
                                :key="day.key"
                                @click="openDay(day)"
                                class="rounded-xl border p-1.5 text-center transition min-h-[60px] flex flex-col justify-between"
                                :class="[
                                    getCellClass(day),
                                    day.activities.length ? 'cursor-pointer hover:opacity-90 active:scale-95' : '',
                                    day.isToday && day.activities.length ? 'ring-2 ring-sky-400' : ''
                                ]"
                            >
                                <div class="flex items-center justify-between text-[9px] leading-none opacity-80">
                                    <span class="font-semibold">{{ dayHeaders[idx] }}</span>
                                    <span class="tabular-nums">{{ day.dayNum }}</span>
                                </div>

                                <div v-if="day.activities.length" class="tabular-nums mt-1">
                                    <p class="text-[11px] font-bold leading-tight">
                                        {{ day.km > 0 ? day.km : (day.activities.length + 'x') }}
                                    </p>
                                    <p class="text-[9px] opacity-85 leading-none mt-0.5">
                                        L{{ day.load }}
                                    </p>
                                </div>

                                <div v-else class="text-[9px] opacity-40 mt-1">-</div>
                            </div>
                        </div>

                        <!-- Total Mingguan -->
                        <div class="flex lg:flex-col items-center lg:items-end justify-between lg:justify-center lg:w-28 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l border-sky-100/80 lg:pl-3 tabular-nums">
                            <div class="text-left lg:text-right">
                                <p class="text-sm font-bold text-sky-700 leading-tight">{{ row.totalKm }} km</p>
                                <p class="text-[10px] text-slate-500">{{ formatDuration(row.totalMin) }} • L{{ row.totalLoad }}</p>
                            </div>
                            <p class="text-[10px] font-semibold text-rose-500 lg:mt-1">
                                RHR {{ row.avgRhr ? row.avgRhr + ' bpm' : '-' }}
                            </p>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    `
};
