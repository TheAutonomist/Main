<template>
  <q-layout view="hHh lpR fff" class="ta-layout">
    <q-header class="ta-header" :reveal="$q.screen.lt.md && !backstage" :reveal-offset="120">
      <div class="ta-header__bar ta-container">
        <q-btn
          class="lt-md ta-header__menu"
          flat
          round
          dense
          icon="o_menu"
          aria-label="選單"
          @click="drawer = !drawer"
        />

        <router-link :to="{ name: 'home' }" class="ta-header__brand" aria-label="自治學人 首頁">
          <BrandMark :variant="$q.screen.lt.sm ? 'en' : 'inline'" />
        </router-link>

        <q-space />

        <nav class="ta-header__nav gt-sm">
          <router-link v-for="l in mainLinks" :key="l.label" :to="l.to" class="ta-header__link">
            {{ l.label }}
          </router-link>
        </nav>

        <template v-if="auth.ready || !auth.isSignedIn">
          <q-btn
            v-if="!auth.isSignedIn"
            class="ta-header__login"
            outline
            no-caps
            label="登入"
            :to="{ name: 'login', query: { redirect: route.fullPath } }"
          />
          <q-btn v-else flat round dense class="ta-header__avatar" aria-label="帳號">
            <UserAvatar :name="auth.displayName" :src="auth.photoURL" />
            <q-menu anchor="bottom right" self="top right" :offset="[0, 8]" class="ta-account-menu">
              <div class="ta-account-menu__head">
                <UserAvatar :name="auth.displayName" :src="auth.photoURL" size="lg" />
                <div class="ta-account-menu__id">
                  <div class="ta-account-menu__name">{{ auth.displayName }}</div>
                  <div class="ta-account-menu__email">{{ auth.user?.email }}</div>
                </div>
                <StatusChip v-if="auth.profile" :status="auth.isDisabled ? 'rejected' : auth.profile.role" />
              </div>
              <q-list dense class="ta-account-menu__list">
                <q-item v-close-popup clickable :to="{ name: 'contributions' }">
                  <q-item-section avatar><q-icon name="o_edit_note" /></q-item-section>
                  <q-item-section>投稿</q-item-section>
                </q-item>
                <q-item v-if="auth.isStaff" v-close-popup clickable :to="{ name: 'editor' }">
                  <q-item-section avatar><q-icon name="o_dashboard" /></q-item-section>
                  <q-item-section>編輯台</q-item-section>
                </q-item>
                <q-item v-if="auth.canManageAccounts" v-close-popup clickable :to="{ name: 'accounts' }">
                  <q-item-section avatar><q-icon name="o_manage_accounts" /></q-item-section>
                  <q-item-section>帳號管理</q-item-section>
                </q-item>
                <q-separator class="q-my-xs" />
                <q-item v-close-popup clickable @click="signOut">
                  <q-item-section avatar><q-icon name="o_logout" /></q-item-section>
                  <q-item-section>登出</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </template>
      </div>

      <!-- Nav bar: categories on the public site, admin functions in the back office -->
      <div class="ta-selbar" :class="{ 'ta-selbar--backstage': backstage }">
        <div class="ta-container ta-selbar__inner">
          <q-tabs
            dense
            no-caps
            align="left"
            outside-arrows
            mobile-arrows
            class="ta-selbar__tabs"
            active-color="primary"
            indicator-color="primary"
          >
            <template v-if="backstage">
              <q-route-tab
                v-for="t in backstageTabs"
                :key="t.label"
                :to="t.to"
                :icon="t.icon"
                :label="t.label"
              />
            </template>
            <template v-else>
              <q-route-tab :to="{ name: 'home' }" exact label="最新" />
              <q-route-tab
                v-for="c in CATEGORIES"
                :key="c.key"
                :to="{ name: 'category', params: { category: c.key } }"
                :label="c.label"
              />
            </template>
          </q-tabs>
          <router-link v-if="backstage" :to="{ name: 'home' }" class="ta-selbar__exit gt-xs">
            <q-icon name="o_north_west" size="14px" /> 前台
          </router-link>
        </div>
      </div>
    </q-header>

    <q-drawer v-model="drawer" side="left" behavior="mobile" overlay :width="288" class="ta-drawer">
      <div class="ta-drawer__head">
        <BrandMark variant="stacked" />
      </div>
      <q-list class="ta-drawer__list">
        <q-item clickable :to="{ name: 'home' }" exact @click="drawer = false">
          <q-item-section>最新</q-item-section>
        </q-item>
        <q-item
          v-for="c in CATEGORIES"
          :key="c.key"
          clickable
          :to="{ name: 'category', params: { category: c.key } }"
          @click="drawer = false"
        >
          <q-item-section>{{ c.label }}</q-item-section>
        </q-item>
        <q-separator spaced />
        <q-item
          v-for="l in [...mainLinks, ...staffLinks]"
          :key="l.label"
          clickable
          :to="l.to"
          @click="drawer = false"
        >
          <q-item-section avatar><q-icon :name="l.icon" /></q-item-section>
          <q-item-section>{{ l.label }}</q-item-section>
        </q-item>
      </q-list>
      <div class="ta-drawer__foot">
        <template v-if="auth.isSignedIn">
          <UserAvatar :name="auth.displayName" :src="auth.photoURL" dark />
          <div class="ta-drawer__user">
            <div>{{ auth.displayName }}</div>
            <StatusChip v-if="auth.profile" :status="auth.profile.role" />
          </div>
          <q-btn flat round dense icon="o_logout" aria-label="登出" @click="signOut" />
        </template>
        <q-btn
          v-else
          unelevated
          no-caps
          color="primary"
          class="full-width"
          label="登入"
          :to="{ name: 'login', query: { redirect: route.fullPath } }"
          @click="drawer = false"
        />
      </div>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-footer class="ta-footer">
      <div class="ta-footer__arc" aria-hidden="true" />
      <div class="ta-container ta-footer__inner">
        <router-link :to="{ name: 'home' }" class="ta-footer__brand">
          <BrandMark variant="stacked" />
        </router-link>
        <CategoryLine class="ta-footer__cats" />
        <nav class="ta-footer__links">
          <router-link :to="{ name: 'person-of-the-year' }">年度人物</router-link>
          <router-link :to="{ name: 'about' }">關於</router-link>
          <router-link :to="{ name: 'contributions' }">投稿</router-link>
          <a v-if="about.instagram" :href="about.instagram" target="_blank" rel="noopener">Instagram</a>
          <a v-if="about.email" :href="`mailto:${about.email}`">{{ about.email }}</a>
        </nav>
        <div class="ta-footer__copy">© {{ year }}The Autonomist. All rights reserved.</div>
      </div>
    </q-footer>
  </q-layout>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router';
import { useQuasar } from 'quasar';
import BrandMark from '@/components/BrandMark.vue';
import CategoryLine from '@/components/CategoryLine.vue';
import StatusChip from '@/components/StatusChip.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { CATEGORIES } from '@/constants';
import { useAuthStore } from '@/stores/auth';
import { getAbout } from '@/services/site';
import type { AboutContent } from '@/types/models';

interface NavLink {
  label: string;
  icon: string;
  to: RouteLocationRaw;
}

const $q = useQuasar();
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const drawer = ref(false);
const year = new Date().getFullYear();
const about = reactive<AboutContent>({ content: '', email: '', instagram: '' });

const backstage = computed(
  () =>
    route.meta.access === 'staff' ||
    route.meta.access === 'accounts' ||
    (auth.isStaff && route.name === 'contributions' && route.query.tab === 'review'),
);

const mainLinks = computed<NavLink[]>(() => [
  { label: '年度人物', icon: 'o_military_tech', to: { name: 'person-of-the-year' } },
  { label: '關於', icon: 'o_info', to: { name: 'about' } },
  { label: '投稿', icon: 'o_edit_note', to: { name: 'contributions' } },
  ...(auth.isStaff ? [{ label: '編輯台', icon: 'o_dashboard', to: { name: 'editor' } }] : []),
]);

const staffLinks = computed<NavLink[]>(() =>
  auth.canManageAccounts
    ? [{ label: '帳號管理', icon: 'o_manage_accounts', to: { name: 'accounts' } }]
    : [],
);

const backstageTabs = computed<NavLink[]>(() => [
  { label: '文章', icon: 'o_article', to: { name: 'editor' } },
  { label: '投稿審核', icon: 'o_inbox', to: { name: 'contributions', query: { tab: 'review' } } },
  { label: '編輯群', icon: 'o_groups', to: { name: 'team' } },
  { label: '年度人物', icon: 'o_military_tech', to: { name: 'honorees' } },
  { label: '投票', icon: 'o_how_to_vote', to: { name: 'polls' } },
  ...(auth.canManageAccounts
    ? [{ label: '帳號', icon: 'o_manage_accounts', to: { name: 'accounts' } }]
    : []),
]);

async function signOut() {
  drawer.value = false;
  await auth.signOut();
  if (route.meta.access) await router.replace({ name: 'home' });
}

// When the role changes, immediately leave pages the user no longer has access to
watch(
  () => [auth.ready, auth.role, auth.isSignedIn, auth.profileLoaded] as const,
  ([ready]) => {
    if (!ready || !route.meta.access) return;
    if (!auth.isSignedIn) {
      void router.replace({ name: 'login', query: { redirect: route.fullPath } });
    } else if (!auth.canAccess(route.meta.access)) {
      void router.replace({ name: 'home' });
    }
  },
);

onMounted(async () => {
  Object.assign(about, await getAbout());
});
</script>
