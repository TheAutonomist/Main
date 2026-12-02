// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file
import { defineConfig } from '#q-app';

export default defineConfig(() => {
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
    ],

    extras: ['material-icons-outlined'],

    build: {
      typescript: {
        strict: true,
        vueShim: true,
      },
      vueRouterMode: 'history',
      env: {
        // typed manually in env.d.ts (only set for local emulator runs)
        ignoreType: ['import.meta.env.QCLI_EMULATOR'],
      },
    },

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
