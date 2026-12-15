import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import { router } from './app/router';
import { initPwaInstall } from '@/features/pwa-install/model/pwa-install-state';
import { APP_LOCALE, i18n, translate } from '@/shared/lib/i18n';
import './app/styles/reset.css';
import './app/styles/global.css';

document.documentElement.lang = APP_LOCALE;
const description = document.querySelector('meta[name="description"]');
description?.setAttribute('content', translate('app.description'));
initPwaInstall();

const app = createApp(App);
app.use(createPinia());
app.use(i18n);
app.use(router);
app.mount('#app');

if (import.meta.env.PROD) {
  void import('@/features/pwa-update/model/register-pwa')
    .then(({ registerPwa }) => {
      registerPwa();
    })
    .catch(() => undefined);
}
