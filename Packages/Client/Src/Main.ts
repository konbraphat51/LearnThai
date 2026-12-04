// Application entry: mounts Vue, i18n and the router, loads the store and registers the service worker.
import { createApp } from 'vue';
import { registerSW } from 'virtual:pwa-register';
import App from './App.vue';
import { applyUiLanguage, i18n } from './I18n/I18nSetup.ts';
import { router } from './Router/Routes.ts';
import { getLearnerStore } from './Services/LearnerStore.ts';
import './Styles/Global.css';

const store = getLearnerStore();
createApp(App).use(i18n).use(router).mount('#app');
void store.initialize().then(() => applyUiLanguage(store.ui.settings.uiLanguage));
registerSW({ immediate: true });
