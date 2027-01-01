// views/activities.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'ActivitiesView',
    setup() {
        const { ref, computed, onMounted } = Vue;
        const { useRouter } = VueRouter;
        const router = useRouter();

        const loading = ref(false);
        const errorMsg = ref('');
        const activities = ref([]);
        const searchQuery = ref('');
        const selectedType = ref('run'); // 'run' | 'all' | specific type
        const limit = ref(20);

        const availableTypes = computed(() => {
            const types = new Set(
                activities.value
                    .map((a) => a.type)
                    .filter((t) => t && !t.toLowerCase().includes('run'))
            );
            return Array.from(types).sort();
        });

        const filteredActivities = computed(() => {
            return activities.value.filter((a) => {
                // Filter tipe
                if (selectedType.value === 'run' && !(a.type || '').toLowerCase().includes('run')) {
                    return false;
                }
                if (selectedType.value !== 'run' && selectedType.value !== 'all' && a.type !== selectedType.value) {
                    return false;
                }
                // Filter pencarian nama
                if (searchQuery.value.trim()) {
                    const q = searchQuery.value.toLowerCase();
                    const nameMatch = (a.name || '').toLowerCase().includes(q);
                    const typeMatch = (a.type || '').toLowerCase().includes(q);
                    if (!nameMatch && !typeMatch) return false;
                }
                return true;
            });
        });

        const visibleActivities = computed(() => filteredActivities.value.slice(0, limit.value));
        const hasMore = computed(() => filteredActivities.value.length > limit.value);

        const totalKm = computed(() =>
            filteredActivities.value
                .reduce((acc, a) => acc + (a.distance_km || 0), 0)
                .toFixed(1)
        );

        const loadData = async () => {
            loading.value = true;
            errorMsg.value = '';

            const { data, error } = await sb
                .from('activities')
                .select('*')
                .order('date', { ascending: false })
                .limit(200);

            if (error) {
                errorMsg.value = error.message;
            }
            activities.value = data || [];
            loading.value = false;
        };

        const openDetail = (id) => {
            router.push(`/activity/${id}`);
        };

        const formatDate = (iso) => {
            if (!iso) return '-';
            const d = new Date(iso);
            return d.toLocaleDateString('id-ID', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
        };

        const formatDuration = (min) => {
            if (!min) return '-';
            const total = Math.round(min);
            const h = Math.floor(total / 60);
            const m = total % 60;
            return h > 0 ? `${h}j ${m}m` : `${m}m`;
        };

        onMounted(loadData);

        return {
            loading,
            errorMsg,
            searchQuery,
            selectedType,
            availableTypes,
            filteredActivities,
            visibleActivities,
            hasMore,
            limit,
            totalKm,
            loadData,
            openDetail,
            formatDate,
            formatDuration,
        };
    },
    template: `
        <div class="space-y-4">
            <!-- Bar Filter & Pencarian -->
            <section class="card-ocean rounded-2xl p-3 space-y-2.5">
                <div class="flex flex-col sm:flex-row gap-2">
                    <div class="relative flex-1">
                        <input
                            v-model="searchQuery"
                            type="text"
                            placeholder="Cari nama sesi..."
                            class="w-full bg-white border border-sky-200 rounded-xl pl-3.5 pr-3 py-2 text-xs text-sky-950 placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                        />
                    </div>
                    <div class="flex items-center gap-2">
                        <select
                            v-model="selectedType"
                            class="flex-1 sm:flex-none bg-white border border-sky-200 rounded-xl px-3 py-2 text-xs font-medium text-sky-900"
                        >
                            <option value="run">Lari (Run)</option>
                            <option value="all">Semua Aktivitas</option>
                            <option v-for="t in availableTypes" :key="t" :value="t">{{ t }}</option>
                        </select>
                        <button
                            @click="loadData"
                            :disabled="loading"
                            class="btn-ocean text-xs font-semibold px-3.5 py-2 rounded-xl shadow-sm disabled:opacity-60"
                        >
                            {{ loading ? '...' : 'Refresh' }}
                        </button>
                    </div>
                </div>

                <div class="flex items-center justify-between text-[11px] text-slate-500 px-1 tabular-nums">
                    <span>{{ filteredActivities.length }} sesi ditemukan</span>
                    <span class="font-semibold text-sky-700">Total: {{ totalKm }} km</span>
                </div>
            </section>

            <p v-if="errorMsg" class="text-xs text-rose-600 px-1">Error: {{ errorMsg }}</p>

            <!-- Daftar Aktivitas -->
            <section class="space-y-2.5">
                <div
                    v-for="a in visibleActivities"
                    :key="a.id"
                    @click="openDetail(a.id)"
                    class="card-ocean rounded-2xl p-4 cursor-pointer hover:border-sky-300 active:scale-[0.99] transition"
                >
                    <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                            <p class="text-[11px] text-slate-500 tabular-nums">
                                {{ formatDate(a.date) }}
                                <span v-if="a.type" class="text-sky-600 font-medium"> • {{ a.type }}</span>
                            </p>
                            <h3 class="text-sm font-bold text-sky-950 truncate mt-0.5">
                                {{ a.name || a.type }}
                            </h3>
                        </div>

                        <div class="text-right shrink-0 tabular-nums">
                            <p class="text-base font-bold text-sky-600 leading-tight">
                                {{ a.distance_km ?? '-' }} <span class="text-[11px] font-medium text-slate-500">km</span>
                            </p>
                            <p class="text-[11px] text-slate-500">{{ a.avg_pace || '-' }}</p>
                        </div>
                    </div>

                    <div class="grid grid-cols-4 gap-2 mt-3 pt-2.5 border-t border-sky-100/80 text-[11px] tabular-nums">
                        <div>
                            <p class="text-[10px] text-slate-400">Durasi</p>
                            <p class="font-semibold text-sky-900">{{ formatDuration(a.duration_min) }}</p>
                        </div>
                        <div>
                            <p class="text-[10px] text-slate-400">Avg HR</p>
                            <p class="font-semibold text-sky-900">{{ a.avg_hr ? a.avg_hr + ' bpm' : '-' }}</p>
                        </div>
                        <div>
                            <p class="text-[10px] text-slate-400">Elevasi</p>
                            <p class="font-semibold text-sky-900">{{ a.elevation_gain_m != null ? '+' + Math.round(a.elevation_gain_m) + 'm' : '-' }}</p>
                        </div>
                        <div class="text-right">
                            <p class="text-[10px] text-slate-400">Load</p>
                            <p class="font-semibold text-sky-600">{{ a.load ?? '-' }}</p>
                        </div>
                    </div>
                </div>

                <div v-if="!loading && !visibleActivities.length" class="card-ocean rounded-2xl p-8 text-center text-xs text-slate-400">
                    Tidak ada aktivitas untuk filter ini.
                </div>
            </section>

            <!-- Tombol Muat Lebih Banyak -->
            <div v-if="hasMore" class="text-center pt-1">
                <button
                    @click="limit += 20"
                    class="bg-white border border-sky-200 hover:bg-sky-50 text-sky-800 text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow-sm"
                >
                    Muat Lebih Banyak ({{ filteredActivities.length - visibleActivities.length }} tersisa)
                </button>
            </div>
        </div>
    `
};
