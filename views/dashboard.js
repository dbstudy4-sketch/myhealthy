// views/dashboard.js
export default {
    name: 'DashboardView',
    template: `
        <div class="space-y-4">
            <section class="card-ocean rounded-2xl p-6">
                <span class="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">
                    myhealthy v0.1
                </span>
                <h2 class="text-xl font-bold text-sky-950 mt-3">Dashboard aktif</h2>
                <p class="text-sm text-slate-600 mt-1">
                    Shell Vue 3, Router, dan tema putih–biru laut sudah berjalan. Siap disambungkan ke Supabase &amp; Intervals.icu.
                </p>
            </section>

            <section class="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div class="card-ocean rounded-xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Fitness (CTL)</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums text-sky-600">-</p>
                </div>
                <div class="card-ocean rounded-xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Fatigue (ATL)</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums text-rose-500">-</p>
                </div>
                <div class="card-ocean rounded-xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Form (TSB)</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums text-emerald-500">-</p>
                </div>
                <div class="card-ocean rounded-xl p-4">
                    <p class="text-[11px] uppercase tracking-wider text-slate-500">Resting HR</p>
                    <p class="text-2xl font-bold mt-1 tabular-nums text-sky-900">-</p>
                </div>
            </section>
        </div>
    `
};
