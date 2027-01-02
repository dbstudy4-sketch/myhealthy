// components/sidebarView.js
export default {
    name: 'SidebarView',
    props: {
        isOpen: { type: Boolean, default: false }
    },
    emits: ['close'],
    template: `
        <aside
            class="fixed top-0 left-0 z-[90] h-full w-64 transition-transform duration-200 md:translate-x-0"
            :class="isOpen ? 'translate-x-0' : '-translate-x-full'"
        >
            <div class="flex flex-col h-full bg-white/95 backdrop-blur-md border-r border-sky-100 shadow-sm">
                <!-- Brand -->
                <div class="px-6 py-7 flex items-center justify-between">
                    <div class="flex items-center gap-2.5">
                        <div class="w-9 h-9 btn-ocean rounded-xl flex items-center justify-center shadow-md shadow-sky-200">
                            <i data-lucide="zap" class="w-5 h-5 text-white"></i>
                        </div>
                        <span class="text-lg font-black italic text-sky-950 tracking-tight">MYHEALTHY</span>
                    </div>

                    <button
                        @click="$emit('close')"
                        class="md:hidden p-1.5 rounded-lg text-sky-700 hover:bg-sky-100"
                        title="Tutup"
                    >
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                </div>

                <!-- Nav Menu -->
                <nav class="px-4 space-y-1.5 flex-grow overflow-y-auto">
                    <p class="px-3 py-2 text-[10px] font-bold text-sky-500/80 uppercase tracking-[0.2em]">Main Menu</p>

                    <router-link
                        to="/"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="layout-grid" class="w-5 h-5"></i>
                        <span class="text-sm">Dashboard</span>
                    </router-link>

                    

                    <router-link
                        to="/activities"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/activities' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="activity" class="w-5 h-5"></i>
                        <span class="text-sm">Activities</span>
                    </router-link>

                    <router-link
                        to="/training-log"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/training-log' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="calendar-days" class="w-5 h-5 text-sky-500"></i>
                        <span class="text-sm">Training Log</span>
                    </router-link>


                    <router-link
                        to="/sleep"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/sleep' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="moon" class="w-5 h-5 text-indigo-500"></i>
                        <span class="text-sm">Sleep</span>
                    </router-link>

                    <router-link
                        to="/analytics"   class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/analytics' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="trending-up" class="w-5 h-5 text-sky-500"></i>
                        <span class="text-sm">Analytics</span>
                    </router-link>

                    <router-link
                        to="/records"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/records' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="trophy" class="w-5 h-5 text-amber-500"></i>
                        <span class="text-sm">Records</span>
                    </router-link>


                    <!-- Aktifkan satu per satu setelah file views/ dibuat:

                    <router-link
                        to="/tobacco"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/tobacco' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="flame" class="w-5 h-5 text-amber-500"></i>
                        <span class="text-sm">Log Rokok</span>
                    </router-link>

                    <router-link
                        to="/coach"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/coach' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="sparkles" class="w-5 h-5 text-sky-500"></i>
                        <span class="text-sm">AI Coach</span>
                    </router-link>

                    <router-link
                        to="/performance-settings"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition"
                        :class="$route.path === '/performance-settings' ? 'btn-ocean shadow-sm shadow-sky-200 font-semibold' : 'text-sky-900 hover:bg-sky-50'"
                    >
                        <i data-lucide="settings" class="w-5 h-5"></i>
                        <span class="text-sm">Settings</span>
                    </router-link>
                    -->
                </nav>

                <!-- Status Card -->
                <div class="mt-auto p-4 px-5 border-t border-sky-100">
                    <div class="bg-gradient-to-br from-sky-50 to-white rounded-2xl p-3.5 border border-sky-100">
                        <div class="flex items-center justify-between mb-1.5">
                            <p class="text-[10px] font-black text-sky-500 uppercase tracking-widest">Status</p>
                            <span class="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                        </div>
                        <p class="text-xs font-bold text-sky-950 leading-none">Dashboard Ready</p>
                        <p class="text-[10px] text-slate-500 mt-1">Supabase belum terhubung</p>
                    </div>
                </div>
            </div>
        </aside>
    `,
    mounted() {
        if (window.lucide) {
            window.lucide.createIcons();
        }
    }
};
