// views/records.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'RecordsView',
    setup() {
        const { ref, computed, onMounted } = Vue;
        const { useRouter } = VueRouter;
        const router = useRouter();

        const selectedType = ref('run'); // 'run' | 'all'
        const loading = ref(false);
        const errorMsg = ref('');
        const activities = ref([]);

        const parsePaceSec = (paceStr) => {
            if (!paceStr) return null;
            const clean = paceStr.replace('/km', '').trim();
            const parts = clean.split(':');
            if (parts.length !== 2) return null;
            const mins = Number(parts[0]);
            const secs = Number(parts[1]);
            if (Number.isNaN(mins) || Number.isNaN(secs)) return null;
            return mins * 60 + secs;
        };

        const formatDate = (iso) => {
            if (!iso) return '-';
            return new Date(iso).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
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

        // Total Kumulatif
        const totalKm = computed(() =>
            filteredActivities.value.reduce((acc, a) => acc + (Number(a.distance_km) || 0), 0)
        );

        const totalDurationMin = computed(() =>
            filteredActivities.value.reduce((acc, a) => acc + (Number(a.duration_min) || 0), 0)
        );

        const totalElevation = computed(() =>
            Math.round(filteredActivities.value.reduce((acc, a) => acc + (Number(a.elevation_gain_m) || 0), 0))
        );

        const totalSessions = computed(() => filteredActivities.value.length);

        // Helper mencari rekor tertinggi/terendah
        const findMax = (field, minFilter = null) => {
            const list = filteredActivities.value.filter((a) => {
                const val = Number(a[field]);
                if (a[field] == null || Number.isNaN(val) || val <= 0) return false;
                if (minFilter && !minFilter(a)) return false;
                return true;
            });
            if (!list.length) return null;
            return list.reduce((best, cur) => (Number(cur[field]) > Number(best[field]) ? cur : best));
        };

        const recordCards = computed(() => {
            const longestDist = findMax('distance_km');
            const longestDur = findMax('duration_min');
            const maxElev = findMax('elevation_gain_m');
            const maxLoad = findMax('load');
            const bestEf = findMax('icu_efficiency_factor', (a) => (a.distance_km || 0) >= 2);

            // Pace tercepat (minimal 2 km agar tidak bias oleh sesi sangat pendek)
            const paceCandidates = filteredActivities.value
                .filter((a) => (a.distance_km || 0) >= 2 && parsePaceSec(a.avg_pace) != null)
                .map((a) => ({ ...a, _paceSec: parsePaceSec(a.avg_pace) }));
            const fastestPace = paceCandidates.length
                ? paceCandidates.reduce((best, cur) => (cur._paceSec < best._paceSec ? cur : best))
                : null;

            return [
                {
                    key: 'distance',
                    title: 'Jarak Terjauh',
                    value: longestDist ? `${longestDist.distance_km} km` : '-',
                    item: longestDist,
                    color: 'text-sky-600',
                    icon: 'map-pin',
                },
                {
                    key: 'duration',
                    title: 'Durasi Terlama',
                    value: longestDur ? formatDuration(longestDur.duration_min) : '-',
                    item: longestDur,
                    color: 'text-indigo-600',
                    icon: 'clock',
                },
                {
                    key: 'pace',
                    title: 'Pace Tercepat (≥2 km)',
                    value: fastestPace ? fastestPace.avg_pace : '-',
                    item: fastestPace,
                    color: 'text-emerald-600',
                    icon: 'zap',
                },
                {
                    key: 'elevation',
                    title: 'Elevasi Tertinggi',
                    value: maxElev ? `+${Math.round(maxElev.elevation_gain_m)} m` : '-',
                    item: maxElev,
                    color: 'text-amber-600',
                    icon: 'mountain',
                },
                {
                    key: 'load',
                    title: 'Training Load Terbesar',
                    value: maxLoad ? `L${maxLoad.load}` : '-',
                    item: maxLoad,
                    color: 'text-rose-500',
                    icon: 'flame',
                },
                {
                    key: 'ef',
                    title: 'Efisiensi Terbaik (EF)',
                    value: bestEf ? Number(bestEf.icu_efficiency_factor).toFixed(2) : '-',
                    item: bestEf,
                    color: 'text-sky-800',
                    icon: 'trending-up',
                },
            ];
        });

        // Milestone jarak kumulatif
        const milestones = computed(() => {
            const km = totalKm.value;
            const targets = [50, 100, 250, 500, 1000, 1500, 2000];
            return targets.map((t) => {
                const pct = Math.min(100, Number(((km / t) * 100).toFixed(1)));
                return {
                    target: t,
                    pct,
                    done: km >= t,
                };
            });
        });

        const nextMilestone = computed(() => {
            return milestones.value.find((m) => !m.done) || milestones.value[milestones.value.length - 1];
        });

        const openDetail = (item) => {
            if (!item?.id) return;
            router.push(`/activity/${item.id}`);
        };

        const loadData = async () => {
            loading.value = true;
            errorMsg.value = '';

            const { data, error } = await sb
                .from('activities')
                .select('id, date, type, name, distance_km, duration_min, avg_pace, elevation_gain_m, load, icu_efficiency_factor')
                .order('date', { ascending: false })
                .limit(500);

            if (error) {
                errorMsg.value = error.message;
            }
            activities.value = data || [];
            loading.value = false;

            if (window.lucide) {
                Vue.nextTick(() => window.lucide.createIcons());
            }
        };

        onMounted(loadData);

        return {
            selectedType,
            loading,
            errorMsg,
            totalKm,
            totalDurationMin,
            totalElevation,
            totalSessions,
            recordCards,
            milestones,
            nextMilestone,
            formatDate,
            formatDuration,
            openDetail,
            loadData,
        };
    },
    template: `
        <div class="space-y-4">
            <!-- Bar Filter -->
            <section class="card-ocean rounded-2xl p-3 flex items-center justify-between gap-2">
                <select
                    v-model="selectedType"
                    class="bg-white border border-sky-200 rounded-xl px-3 py-1.5 text-xs font-medium text-sky-900"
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
            </section>

            <p v-if="errorMsg" class="text-xs text-rose-600 px-1">Error: {{ errorMsg }}</p>

            <!-- Total Kumulatif -->
            <section class="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Total Jarak</p>
                    <p class="text-2xl font-bold mt-1 text-sky-600">{{ totalKm.toFixed(1) }} <span class="text-xs font-medium text-slate-500">km</span></p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Total Sesi</p>
                    <p class="text-2xl font-bold mt-1 text-sky-900">{{ totalSessions }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Total Durasi</p>
                    <p class="text-2xl font-bold mt-1 text-sky-900">{{ formatDuration(totalDurationMin) }}</p>
                </div>
                <div class="card-ocean rounded-2xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Total Elevasi</p>
                    <p class="text-2xl font-bold mt-1 text-amber-600">+{{ totalElevation }} <span class="text-xs font-medium text-slate-500">m</span></p>
                </div>
            </section>

            <!-- Rekor Sesi Terbaik -->
            <section class="space-y-2.5">
                <h2 class="text-sm font-bold text-sky-950 px-1">Rekor Sesi Terbaik</h2>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div
                        v-for="r in recordCards"
                        :key="r.key"
                        @click="openDetail(r.item)"
                        class="card-ocean rounded-2xl p-4 transition"
                        :class="r.item ? 'cursor-pointer hover:border-sky-300 active:scale-[0.99]' : 'opacity-70'"
                    >
                        <div class="flex items-start justify-between gap-2">
                            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{{ r.title }}</p>
                            <i :data-lucide="r.icon" class="w-4 h-4 shrink-0" :class="r.color"></i>
                        </div>
                        <p class="text-2xl font-bold mt-2 tabular-nums" :class="r.color">{{ r.value }}</p>
                        <div v-if="r.item" class="mt-2 pt-2 border-t border-sky-100/80">
                            <p class="text-xs font-semibold text-sky-950 truncate">{{ r.item.name || r.item.type }}</p>
                            <p class="text-[10px] text-slate-500 mt-0.5 tabular-nums">{{ formatDate(r.item.date) }}</p>
                        </div>
                        <p v-else class="mt-2 text-[11px] text-slate-400">Belum ada data</p>
                    </div>
                </div>
            </section>

            <!-- Milestone Jarak -->
            <section class="card-ocean rounded-2xl p-4">
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-bold text-sky-950">Milestone Jarak Kumulatif</h2>
                    <span v-if="nextMilestone && !nextMilestone.done" class="text-[11px] font-semibold text-sky-600 tabular-nums">
                        Sisa {{ (nextMilestone.target - totalKm).toFixed(1) }} km ke {{ nextMilestone.target }} km
                    </span>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                    <div
                        v-for="m in milestones"
                        :key="m.target"
                        class="rounded-xl p-3 border transition"
                        :class="m.done ? 'bg-emerald-50/70 border-emerald-200' : 'bg-sky-50/50 border-sky-100'"
                    >
                        <div class="flex items-center justify-between text-xs mb-1.5">
                            <span class="font-bold" :class="m.done ? 'text-emerald-700' : 'text-sky-950'">{{ m.target }} km</span>
                            <span class="text-[10px] font-semibold" :class="m.done ? 'text-emerald-600' : 'text-slate-500'">
                                {{ m.done ? 'Tercapai' : m.pct + '%' }}
                            </span>
                        </div>
                        <div class="w-full h-2 bg-white rounded-full overflow-hidden border border-sky-100/70">
                            <div
                                class="h-full rounded-full transition-all duration-300"
                                :class="m.done ? 'bg-emerald-500' : 'bg-sky-500'"
                                :style="{ width: m.pct + '%' }"
                            ></div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    `
};
