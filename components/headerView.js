// components/headerView.js
export default {
    name: 'HeaderView',
    template: `
        <header class="sticky top-0 z-30 card-ocean border-x-0 border-t-0 px-4 md:px-6 py-3">
            <div class="flex items-center gap-3 w-full">
                <button
                    @click="$emit('toggle-sidebar')"
                    class="md:hidden p-2 rounded-xl text-sky-800 hover:bg-sky-100 active:scale-95 transition"
                    title="Menu"
                >
                    <i data-lucide="menu" class="w-5 h-5"></i>
                </button>

                <router-link to="/" class="font-bold text-base text-sky-950 tracking-tight ml-1">
                    {{ $route.meta?.title || 'myhealthy' }}
                </router-link>

                <div class="ml-auto flex items-center gap-2">
                    <!-- Aktifkan nanti jika halaman profil sudah dibuat:
                    <router-link to="/profil" class="p-2 rounded-xl text-sky-700 hover:bg-sky-100 transition" title="Profil">
                        <i data-lucide="circle-user" class="w-5 h-5"></i>
                    </router-link>
                    -->
                    <span class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-sky-100 text-sky-700 border border-sky-200">
                        v0.1
                    </span>
                </div>
            </div>
        </header>
    `
};
