// views/activityDetail.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'ActivityDetailView',
    props: {
        id: { type: String, required: true }
    },
    setup(props) {
        const { ref, onMounted, watch } = Vue;
        const { useRouter } = VueRouter;
        const router = useRouter();

        const loading = ref(false);
        const errorMsg = ref('');
        const activity = ref(null);

        const loadDetail = async () => {
            loading.value = true;
            errorMsg.value = '';
            const { data, error } = await sb
                .from('activities')
                .select('*')
                .eq('id', props.id)
                .single();

            if (error) {
                errorMsg.value = error.message;
            } else {
                activity.value = data;
            }
            loading.value = false;
        };

        const goBack = () => router.push('/activities');

        const formatDate = (iso) => {
            if (!iso) return '-';
            return new Date(iso).toLocaleString('id-ID', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        };

        const formatDuration = (min) => {
            if (!min) return '-';
            const total = Math.round(min);
            const h = Math.floor(total / 60);
            const m = total % 60;
            return h > 0 ? `${h}j ${m}m` : `${m}m`;
        };

        onMounted(loadDetail);
        watch(() => props.id, loadDetail);

        return { loading, errorMsg, activity, goBack, formatDate, formatDuration };
    },
    template: `
        <div class="space-y-4">
            <button
                @click="goBack"
                class="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 transition"
            >
                <i data-lucide="arrow-left" class="w-4 h-4"></i>
                <span>Kembali ke Activities</span>
            </button>

            <div v-if="loading" class="card-ocean rounded-2xl p-8 text-center text-xs text-slate-500">
                Memuat detail sesi...
            </div>

            <div v-else-if="errorMsg" class="card-ocean rounded-2xl p-6 text-center text-xs text-rose-600">
                Gagal memuat aktivitas: {{ errorMsg }}
            </div>

            <template v-else-if="activity">
                <!-- Header Sesi -->
                <section class="card-ocean rounded-2xl p-5">
                    <div class="flex flex-wrap items-center gap-2 mb-2">
                        <span class="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-700">
                            {{ activity.type || 'Activity' }}
                        </span>
                        <span v-if="activity.source" class="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {{ activity.source }}
                        </span>
                    </div>
                    <h2 class="text-xl font-bold text-sky-950">{{ activity.name || activity.type }}</h2>
                    <p class="text-xs text-slate-500 mt-1">{{ formatDate(activity.date) }}</p>
                </section>

                <!-- Metrik Utama -->
                <section class="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                    <div class="card-ocean rounded-2xl p-4">
                        <p class="text-[11px] uppercase tracking-wider text-slate-500">Jarak</p>
                        <p class="text-2xl font-bold text-sky-600 mt-1">{{ activity.distance_km ?? '-' }} <span class="text-xs font-medium text-slate-500">km</span></p>
                    </div>
                    <div class="card-ocean rounded-2xl p-4">
                        <p class="text-[11px] uppercase tracking-wider text-slate-500">Durasi</p>
                        <p class="text-2xl font-bold text-sky-900 mt-1">{{ formatDuration(activity.duration_min) }}</p>
                    </div>
                    <div class="card-ocean rounded-2xl p-4">
                        <p class="text-[11px] uppercase tracking-wider text-slate-500">Avg Pace</p>
                        <p class="text-xl font-bold text-sky-900 mt-1">{{ activity.avg_pace || '-' }}</p>
                    </div>
                    <div class="card-ocean rounded-2xl p-4">
                        <p class="text-[11px] uppercase tracking-wider text-slate-500">GAP Pace</p>
                        <p class="text-xl font-bold text-sky-900 mt-1">{{ activity.gap_pace || '-' }}</p>
                    </div>
                </section>

                <!-- Metrik Detail -->
                <section class="card-ocean rounded-2xl p-4">
                    <h3 class="text-sm font-bold text-sky-950 mb-3">Detail Performa</h3>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Avg / Max HR</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">
                                {{ activity.avg_hr ?? '-' }} / {{ activity.max_hr ?? '-' }} bpm
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Cadence</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">
                                {{ activity.cadence ? Math.round(activity.cadence * 2) + ' spm' : '-' }}
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Elevation Gain</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">
                                {{ activity.elevation_gain_m != null ? '+' + Math.round(activity.elevation_gain_m) + ' m' : '-' }}
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Training Load</p>
                            <p class="text-sm font-bold text-sky-600 mt-0.5">{{ activity.load ?? '-' }}</p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">CTL / ATL Saat Sesi</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">
                                {{ activity.ctl ?? '-' }} / {{ activity.atl ?? '-' }}
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">RPE</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">{{ activity.rpe ?? '-' }}</p>
                        </div>
                    </div>
                </section>
            </template>
        </div>
    `
};
