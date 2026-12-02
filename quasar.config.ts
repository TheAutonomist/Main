// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file
import { defineConfig } from '#q-app';
import { SITE_URL } from './src/config/site';

export default defineConfig((ctx) => {
  return {
    boot: ['firebase', 'auth'],

    css: [
      'app.css',
      'layout.css',
      'components.css',
      'home.css',
      'article.css',
      'about.css',
      'login.css',
      'editor.css',
      'article-editor.css',
      'contributions.css',
      'accounts.css',
      'editors.css',
      'poy.css',
      'poy-admin.css',
    ],

    extras: ['material-icons-outlined'],

    build: {
      typescript: {
        strict: true,
        vueShim: true,
      },
      vueRouterMode: 'history',
      // GitHub Pages serves the site from a sub-path (/Main/); dev stays at the root
      publicPath: ctx.prod ? new URL(SITE_URL).pathname : '/',
      env: {
        // typed manually in env.d.ts (only set for local emulator runs)
        ignoreType: ['import.meta.env.QCLI_EMULATOR'],
      },
    },

    htmlVariables: { siteUrl: SITE_URL },

    devServer: {
      open: false,
    },

    framework: {
      config: {
        brand: {
          primary: '#3c6351',
          secondary: '#2a4a3c',
          accent: '#9a7b4f',
          dark: '#1b2420',
          'dark-page': '#111814',
          positive: '#3c6351',
          negative: '#a23b2f',
          info: '#3f6178',
          warning: '#b8862b',
        },
        notify: { position: 'top', timeout: 2200 },
        loadingBar: { color: 'primary', size: '2px' },
      },
      iconSet: 'material-icons-outlined',
      lang: 'zh-TW',
      plugins: ['Notify', 'Dialog', 'LoadingBar', 'Meta'],
    },

    animations: [],
  };
});
