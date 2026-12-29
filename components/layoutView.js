// components/layoutView.js
export default {
    name: 'LayoutView',
    template: `
        <div class="min-h-screen flex" :class="{ 'sidebar-open': isSidebarOpen }">
            <!-- Backdrop Mobile -->
            <div
                v-if="isSidebarOpen"
                @click="toggleSidebar"
                class="fixed inset-0 bg-sky-950/20 backdrop-blur-sm z-[80] md:hidden"
            ></div>

            <sidebar-component :is-open="isSidebarOpen" @close="toggleSidebar"></sidebar-component>

            <div class="flex-1 flex flex-col min-w-0 md:pl-64">
                <header-component @toggle-sidebar="toggleSidebar"></header-component>

                <main class="flex-1 w-full max-w-5xl mx-auto px-4 py-6">
                    <router-view></router-view>
                </main>
            </div>
        </div>
    `
};
