// js/router.js
import { Logger } from './services/debug.js';

const Dashboard = () => import('../views/dashboard.js');

// Aktifkan satu per satu setelah file di folder views/ dibuat:
const Activities = () => import('../views/activities.js');
const ActivityDetail = () => import('../views/activityDetail.js');
// const Tobacco = () => import('../views/TobaccoEngine.js');
const Sleep = () => import('../views/sleep.js');
const Analytics = () => import('../views/analytics.js');
const TrainingLog = () => import('../views/trainingLog.js');
const Records = () => import('../views/records.js');



const routes = [
    {
        path: '/',
        name: 'dashboard',
        component: Dashboard,
        meta: { title: 'Ringkasan' }
    },
    {
        path: '/activities',
        name: 'activities',
        component: Activities,
        meta: { title: 'Aktivitas' }
    },
    {
        path: '/activity/:id',
        name: 'activity-detail',
        component: ActivityDetail,
        props: true,
        meta: { title: 'Detail Aktivitas' }
    },
    {
        path: '/analytics',
        name: 'analytics',
        component: Analytics,
        meta: { title: 'Analytics' }
    },
        {
        path: '/training-log',
        name: 'training-log',
        component: TrainingLog,
        meta: { title: 'Training Log' }
    },

        {
        path: '/records',
        name: 'records',
        component: Records,
        meta: { title: 'Rekor & Milestone' }
    },
    
    /*
    {
        path: '/tobacco',
        name: 'tobacco',
        component: Tobacco,
        meta: { title: 'Log Rokok' }
    }, */
    {
        path: '/sleep',
        name: 'sleep',
        component: Sleep,
        meta: { title: 'Tidur & Recovery' }
    },
    {
        path: '/:pathMatch(.*)*',
        redirect: '/'
    }
];

export const router = VueRouter.createRouter({
    history: VueRouter.createWebHashHistory(),
    routes
});

router.beforeEach((to, from, next) => {
    Logger.info(`Router: Navigating from ${from.path} to ${to.path}`);
    document.body.classList.remove('sidebar-open');
    next();
});

router.afterEach((to) => {
    window.scrollTo(0, 0);
    if (to.meta?.title) {
        document.title = `${to.meta.title} — myhealthy`;
    }
    Logger.info(`Router: Successfully loaded ${to.name}`);
});
