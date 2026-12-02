import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '@/boot/firebase';
import { ACCOUNT_ADMIN_ROLES, STAFF_ROLES, roleCanAccess } from '@/constants';
import type { Access, Role, UserProfile } from '@/types/models';

function fallbackName(u: User): string {
  return u.displayName || u.email?.split('@')[0] || '會員';
}

const READY_TIMEOUT_MS = 8000;

/** Creates the member profile on first sign-in (rules only allow role 'user') */
async function ensureProfile(u: User): Promise<void> {
  const ref = doc(db, 'users', u.uid);
  await setDoc(ref, {
    email: u.email ?? '',
    displayName: fallbackName(u),
    photoURL: u.photoURL ?? '',
    role: 'user',
    disabled: false,
    createdAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  });
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const profile = ref<UserProfile | null>(null);
  const ready = ref(false);
  /** False until the signed-in user's profile (and therefore role) is actually known */
  const profileLoaded = ref(false);

  let resolveReady: () => void = () => {};
  const readyPromise = new Promise<void>((r) => (resolveReady = r));
  let unsubProfile: Unsubscribe | null = null;
  let started = false;

  const markReady = () => {
    if (!ready.value) {
      ready.value = true;
      resolveReady();
    }
  };

  const isSignedIn = computed(() => !!user.value);
  const isDisabled = computed(() => !!profile.value?.disabled);
  /** A disabled account is treated as having no role */
  const role = computed<Role | null>(() =>
    profile.value && !profile.value.disabled ? profile.value.role : null,
  );
  const isStaff = computed(() => !!role.value && STAFF_ROLES.includes(role.value));
  const canManageAccounts = computed(
    () => !!role.value && ACCOUNT_ADMIN_ROLES.includes(role.value),
  );
  const isDeveloper = computed(() => role.value === 'developer');
  const displayName = computed(
    () => profile.value?.displayName || (user.value ? fallbackName(user.value) : ''),
  );
  /** Prefer the live provider photo; the stored copy may be empty or stale */
  const photoURL = computed(() => user.value?.photoURL || profile.value?.photoURL || '');

  /** Actor recorded when writing logs */
  const actor = computed(() => ({ uid: user.value?.uid ?? '', name: displayName.value }));

  function canAccess(access: Access | undefined): boolean {
    if (!access) return true;
    if (!isSignedIn.value) return false;
    // Role not known yet (slow network): let the page render; Firestore rules still
    // guard the data, and the layout re-checks as soon as the profile arrives.
    if (!profileLoaded.value) return true;
    return roleCanAccess(role.value ?? (isDisabled.value ? null : 'user'), access);
  }

  function init() {
    if (started) return;
    started = true;

    // Never let route guards wait forever on a slow or unreachable Firestore
    setTimeout(markReady, READY_TIMEOUT_MS);

    onAuthStateChanged(auth, (u) => {
      unsubProfile?.();
      unsubProfile = null;
      user.value = u;
      profileLoaded.value = false;
      if (!u) {
        profile.value = null;
        markReady();
        return;
      }

      // Subscribe right away; create the profile on first sign-in and record
      // the login time without blocking readiness on either write.
      let touched = false;
      let creating = false;
      const ref = doc(db, 'users', u.uid);
      unsubProfile = onSnapshot(
        ref,
        (snap) => {
          const data = snap.data();
          if (!data) {
            if (creating) return;
            creating = true;
            ensureProfile(u).catch((e: unknown) => {
              console.error('[auth] profile', e);
              profile.value = null;
              profileLoaded.value = true;
              markReady();
            });
            return;
          }
          profile.value = {
            uid: snap.id,
            email: '',
            displayName: '',
            photoURL: '',
            role: 'user',
            disabled: false,
            createdAt: null,
            lastLoginAt: null,
            ...data,
          } as UserProfile;
          profileLoaded.value = true;
          markReady();
          if (!touched && !creating) {
            touched = true;
            // Keep the stored photo in sync so account lists show the current one
            const photo = u.photoURL ?? '';
            void updateDoc(ref, {
              lastLoginAt: serverTimestamp(),
              ...(photo && photo !== data.photoURL ? { photoURL: photo } : {}),
            }).catch(() => {});
          }
        },
        () => {
          profile.value = null;
          profileLoaded.value = true;
          markReady();
        },
      );
    });
  }

  const whenReady = () => readyPromise;

  async function signInWithGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  }

  async function signOut() {
    await fbSignOut(auth);
  }

  return {
    user,
    profile,
    ready,
    profileLoaded,
    isSignedIn,
    isDisabled,
    role,
    isStaff,
    canManageAccounts,
    isDeveloper,
    displayName,
    photoURL,
    actor,
    canAccess,
    init,
    whenReady,
    signInWithGoogle,
    signOut,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAuthStore, import.meta.hot));
}
