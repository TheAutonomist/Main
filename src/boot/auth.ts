import { defineBoot } from '#q-app';
import { useAuthStore } from '@/stores/auth';

export default defineBoot(({ router, store }) => {
  const auth = useAuthStore(store);
  auth.init();

  router.beforeEach(async (to) => {
    const access = to.meta.access;
    if (!access) return true;
    await auth.whenReady();
    if (!auth.isSignedIn) return { name: 'login', query: { redirect: to.fullPath } };
    if (!auth.canAccess(access)) return { name: 'home' };
    return true;
  });
});
