// Hash-based routes so the app works from any static host path and offline.
import { createRouter, createWebHashHistory } from 'vue-router';
import HomeView from '../Views/HomeView.vue';

/** App router. */
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/session', name: 'session', component: () => import('../Views/SessionView.vue'), meta: { isFullScreen: true } },
    { path: '/assessment', name: 'assessment', component: () => import('../Views/AssessmentView.vue'), meta: { isFullScreen: true } },
    { path: '/progress', name: 'progress', component: () => import('../Views/ProgressView.vue') },
    { path: '/settings', name: 'settings', component: () => import('../Views/SettingsView.vue') },
  ],
});
