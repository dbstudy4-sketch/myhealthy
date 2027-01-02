// views/activityDetail.js
import { sb } from '../js/services/supabase.js';

export default {
    name: 'ActivityDetailView',
    props: {
        id: { type: String, required: true }
    },
    setup(props) {
        const { ref, computed, onMounted, watch } = Vue;
        const { useRouter } = VueRouter;
        const router = useRouter();

        const loading = ref(false);
        const errorMsg = ref('');
        const activity = ref(null);

        const zoneMeta = [
            { key: 'Z1', label: 'Recovery', bar: 'bg-slate-400', text: 'text-slate-600' },
            { key: 'Z2', label: 'Endurance', bar: 'bg-sky-400', text: 'text-sky-600' },
            { key: 'Z3', label: 'Tempo', bar: 'bg-emerald-500', text: 'text-emerald-600' },
            { key: 'Z4', label: 'Threshold', bar: 'bg-amber-500', text: 'text-amber-600' },
            { key: 'Z5', label: 'VO2 Max', bar: 'bg-orange-500', text: 'text-orange-600' },
            { key: 'Z6', label: 'Anaerobic', bar: 'bg-rose-500', text: 'text-rose-600' },
            { key: 'Z7', label: 'Neuromuscular', bar: 'bg-purple-600', text: 'text-purple-600' },
        ];

        const formatSec = (sec) => {
            if (!sec || sec <= 0) return '0:00';
            const total = Math.round(sec);
            const h = Math.floor(total / 3600);
            const m = Math.floor((total % 3600) / 60);
            const s = total % 60;
            if (h > 0) {
                return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
            }
            return `${m}:${String(s).padStart(2, '0')}`;
        };

        const hrZones = computed(() => {
            const raw = activity.value?.hr_zone_times;
            if (!Array.isArray(raw) || !raw.length) return [];

            const total = raw.reduce((acc, s) => acc + (Number(s) || 0), 0);
            if (total <= 0) return [];

            // Tampilkan minimal Z1–Z5; Z6/Z7 ikut muncul jika ada waktunya
            return raw
                .map((sec, idx) => {
                    const val = Number(sec) || 0;
                    const meta = zoneMeta[idx] || {
                        key: `Z${idx + 1}`,
                        label: 'Zone',
                        bar: 'bg-sky-500',
                        text: 'text-sky-600',
                    };
                    return {
                        ...meta,
                        sec: val,
                        pct: Number(((val / total) * 100).toFixed(1)),
                        formatted: formatSec(val),
                    };
                })
                .filter((z, idx) => idx < 5 || z.sec > 0);
        });

        const totalHrZoneTime = computed(() => {
            const raw = activity.value?.hr_zone_times;
            if (!Array.isArray(raw)) return 0;
            return raw.reduce((acc, s) => acc + (Number(s) || 0), 0);
        });

        const feelLabel = computed(() => {
            const f = activity.value?.feel;
            if (f == null) return '-';
            const map = { 1: 'Sangat Kuat', 2: 'Kuat', 3: 'Normal', 4: 'Berat', 5: 'Sangat Berat' };
            return map[f] ? `${f}/5 • ${map[f]}` : `${f}/5`;
        });

        const decouplingClass = computed(() => {
            const d = activity.value?.decoupling;
            if (d == null) return 'text-sky-900';
            if (d <= 5) return 'text-emerald-600';
            if (d <= 10) return 'text-amber-600';
            return 'text-rose-600';
        });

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

        return {
            loading,
            errorMsg,
            activity,
            hrZones,
            totalHrZoneTime,
            feelLabel,
            decouplingClass,
            goBack,
            formatDate,
            formatDuration,
            formatSec,
        };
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

                <!-- Distribusi Zona HR -->
                <section class="card-ocean rounded-2xl p-4">
                    <div class="flex items-center justify-between mb-3">
                        <h3 class="text-sm font-bold text-sky-950">Distribusi Zona HR</h3>
                        <span v-if="totalHrZoneTime > 0" class="text-[11px] text-slate-500 tabular-nums">
                            Total {{ formatSec(totalHrZoneTime) }}
                        </span>
                    </div>

                    <div v-if="hrZones.length" class="space-y-2.5 tabular-nums">
                        <div v-for="z in hrZones" :key="z.key" class="space-y-1">
                            <div class="flex items-center justify-between text-xs">
                                <div class="flex items-center gap-2">
                                    <span class="font-bold w-6" :class="z.text">{{ z.key }}</span>
                                    <span class="text-slate-600 text-[11px]">{{ z.label }}</span>
                                </div>
                                <div class="text-right">
                                    <span class="font-semibold text-sky-950">{{ z.formatted }}</span>
                                    <span class="text-[11px] text-slate-500 ml-1.5 w-11 inline-block">{{ z.pct }}%</span>
                                </div>
                            </div>
                            <div class="w-full h-2.5 bg-sky-100/80 rounded-full overflow-hidden">
                                <div
                                    class="h-full rounded-full transition-all duration-300"
                                    :class="z.bar"
                                    :style="{ width: z.pct + '%' }"
                                ></div>
                            </div>
                        </div>
                    </div>

                    <p v-else class="py-4 text-center text-xs text-slate-400">
                        Data zona HR belum tersedia untuk sesi ini. Jalankan sinkronisasi setelah kolom <code>hr_zone_times</code> ditambahkan.
                    </p>
                </section>

                <!-- Detail Performa -->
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

                <!-- Metrik Lanjutan -->
                <section class="card-ocean rounded-2xl p-4">
                    <h3 class="text-sm font-bold text-sky-950 mb-3">Metrik Lanjutan</h3>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Efficiency Factor (EF)</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">
                                {{ activity.icu_efficiency_factor != null ? Number(activity.icu_efficiency_factor).toFixed(2) : '-' }}
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Decoupling (Pa:Hr)</p>
                            <p class="text-sm font-bold mt-0.5" :class="decouplingClass">
                                {{ activity.decoupling != null ? Number(activity.decoupling).toFixed(1) + '%' : '-' }}
                            </p>
                            <p v-if="activity.decoupling != null" class="text-[10px] text-slate-400 mt-0.5">
                                {{ activity.decoupling <= 5 ? 'Aerobik solid' : 'Ada cardiac drift' }}
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Intensity (IF)</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">
                                {{ activity.intensity != null ? Number(activity.intensity).toFixed(1) + '%' : '-' }}
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">Calories</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">
                                {{ activity.calories != null ? activity.calories + ' kcal' : '-' }}
                            </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3 col-span-2 sm:col-span-2">
                            <p class="text-[10px] uppercase text-slate-500">Feel</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">{{ feelLabel }}</p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">TRIMP</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">{{ activity.trimp != null ? Math.round(activity.trimp) : '-' }} </p>
                        </div>
                        <div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
                            <p class="text-[10px] uppercase text-slate-500">HRRc</p>
                            <p class="text-sm font-bold text-sky-900 mt-0.5">{{ activity.hrrc != null ? activity.hrrc + ' bpm' : '-' }}</p>
                        </div>
<div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
    <p class="text-[10px] uppercase text-slate-500">Polarization Index</p>
    <p class="text-sm font-bold text-sky-900 mt-0.5">
        {{ activity.polarization_index != null ? Number(activity.polarization_index).toFixed(2) : '-' }}
    </p>
</div>
<div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
    <p class="text-[10px] uppercase text-slate-500">S-RPE</p>
    <p class="text-sm font-bold text-sky-900 mt-0.5">
        {{ activity.session_rpe ?? (activity.rpe && activity.duration_min ? Math.round(activity.rpe * activity.duration_min) : '-') }}
    </p>
</div>
<div class="bg-sky-50/70 border border-sky-100 rounded-xl p-3">
    <p class="text-[10px] uppercase text-slate-500">Stride Length</p>
    <p class="text-sm font-bold text-sky-900 mt-0.5">
        {{ activity.stride_length != null ? Number(activity.stride_length).toFixed(2) + ' m' : '-' }}
    </p>
</div>

                    </div>
                </section>
            </template>
        </div>
    `
};
