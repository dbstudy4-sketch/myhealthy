// components/header.js
import headerView from './headerView.js';

export default {
    ...headerView,
    emits: ['toggle-sidebar'],
    mounted() {
        if (window.lucide) window.lucide.createIcons();
    }
};
