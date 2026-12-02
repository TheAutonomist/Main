import { defineRouter } from '#q-app';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';
import routes from './routes';

export default defineRouter(() => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory;

  const router = createRouter({
    scrollBehavior: (to, from, saved) => {
      if (saved) return saved;
      if (to.name === from.name && to.name === 'contributions') return false;
      return { left: 0, top: 0 };
    },
    routes,
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  });

  // A lazy route chunk can fail to load after a new deploy (old hashed files
  // are gone) or while the dev server restarts. Do a full load of the target
  // page instead of leaving the user stuck on a failed navigation.
  router.onError((err: unknown, to) => {
    if (!isChunkLoadError(err) || import.meta.env.QUASAR_SERVER) {
      console.error(err);
      return;
    }
    const href = router.resolve(to).href;
    // Reload at most once per target within 10s to avoid a reload loop
    // when the chunk is genuinely missing.
    const key = 'chunk-reload';
    try {
      const last = JSON.parse(sessionStorage.getItem(key) ?? 'null') as {
        href: string;
        at: number;
      } | null;
      if (last && last.href === href && Date.now() - last.at < 10_000) {
        console.error(err);
        return;
      }
      sessionStorage.setItem(key, JSON.stringify({ href, at: Date.now() }));
    } catch {
      // Storage unavailable (private mode etc.): reload anyway
    }
    window.location.assign(href);
  });

  return router;
});

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    // Safari / Chrome / Firefox wording respectively
    /Importing a module script failed/i.test(msg) ||
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg)
  );
}
