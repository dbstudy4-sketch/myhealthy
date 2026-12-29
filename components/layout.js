// components/layout.js
import layoutView from './layoutView.js';
import Header from './header.js';
import Sidebar from './sidebarView.js';
import { Logger } from '../js/services/debug.js';

export default {
    ...layoutView,
    components: {
        'header-component': Header,
        'sidebar-component': Sidebar
    },
    setup() {
        const { ref } = Vue;
        const isSidebarOpen = ref(false);

        const toggleSidebar = () => {
            isSidebarOpen.value = !isSidebarOpen.value;
            document.body.style.overflow = isSidebarOpen.value ? 'hidden' : '';
        };

        return {
            isSidebarOpen,
            toggleSidebar
        };
    },
    watch: {
        '$route'() {
            this.isSidebarOpen = false;
            document.body.style.overflow = '';

            Vue.nextTick(() => {
                if (window.lucide) window.lucide.createIcons();
            });
        }
    },
    mounted() {
        Logger.info('Master Layout Mounted');

        if (window.lucide) {
            window.lucide.createIcons();
        } else {
            Logger.warn('Lucide library not detected!');
        }
    }
};
