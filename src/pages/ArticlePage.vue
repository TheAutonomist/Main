<template>
  <q-page class="article-page">
    <div v-if="loading" class="ta-container article-head">
      <q-skeleton type="text" width="80px" />
      <q-skeleton type="text" height="56px" />
      <q-skeleton type="text" width="40%" />
    </div>

    <div v-else-if="!article" class="ta-container">
      <EmptyState icon="o_search_off" label="找不到文章">
        <q-btn outline color="primary" no-caps label="回首頁" :to="{ name: 'home' }" />
      </EmptyState>
    </div>

    <template v-else>
      <div v-if="article.status !== 'published'" class="article-preview">
        <div class="ta-container article-preview__inner">
          <q-icon name="o_visibility" />
          <span>預覽</span>
          <StatusChip :status="article.status" />
        </div>
      </div>

      <header class="ta-container article-head">
        <router-link
          class="ta-kicker"
          :to="{ name: 'category', params: { category: article.category } }"
        >
          {{ CATEGORY_LABEL[article.category] }}
        </router-link>
        <h1 class="article-head__title">{{ article.title || '（未命名）' }}</h1>
        <p v-if="article.subtitle" class="article-head__sub">{{ article.subtitle }}</p>
        <div class="article-head__meta">
          <span v-if="article.authorName" class="article-head__author">
            {{ article.authorName }}
          </span>
          <time v-if="article.publishedAt">{{ formatDate(article.publishedAt) }}</time>
          <q-space />
          <q-btn
            v-for="s in socialLinks"
            :key="s.key"
            flat
            round
            dense
            :icon="s.icon"
            :aria-label="s.label"
            :href="s.href"
            target="_blank"
            rel="noopener"
          >
            <q-tooltip>{{ s.label }}</q-tooltip>
          </q-btn>
          <q-btn flat round dense icon="o_share" aria-label="分享" @click="share">
            <q-tooltip>分享</q-tooltip>
          </q-btn>
          <q-btn
            v-if="auth.isStaff"
            outline
            dense
            no-caps
            color="primary"
            icon="o_tune"
            label="管理"
            class="article-head__manage"
            :to="{ name: 'article-editor', params: { id: article.id } }"
          />
        </div>
      </header>

      <div class="article-body ta-read" v-html="html" />

      <section v-if="appendixHtml" class="article-appendix ta-read">
        <h2 class="article-appendix__title">附錄</h2>
        <div class="article-body" v-html="appendixHtml" />
      </section>

      <section v-if="related.length" class="ta-container article-related">
        <router-link
          class="article-related__title"
          :to="{ name: 'category', params: { category: article.category } }"
        >
          {{ CATEGORY_LABEL[article.category] }}
          <q-icon name="o_east" size="18px" />
        </router-link>
        <div class="article-related__grid">
          <ArticleCard v-for="a in related" :key="a.id" :article="a" />
        </div>
      </section>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { copyToClipboard, useMeta, useQuasar } from 'quasar';
import ArticleCard from '@/components/ArticleCard.vue';
import EmptyState from '@/components/EmptyState.vue';
import StatusChip from '@/components/StatusChip.vue';
import { SITE_URL } from '@/config/site';
import { CATEGORY_LABEL, SOCIAL_LINKS } from '@/constants';
import { getArticle, listPublished } from '@/services/articles';
import { useAuthStore } from '@/stores/auth';
import { formatDate } from '@/utils/format';
import { isBlankHtml, sanitize } from '@/utils/html';
import { parseSocialUrl } from '@/utils/url';
import type { Article } from '@/types/models';

const props = defineProps<{ id: string }>();

const $q = useQuasar();
const auth = useAuthStore();

const article = ref<Article | null>(null);
const related = ref<Article[]>([]);
const loading = ref(true);

const html = computed(() => sanitize(article.value?.content ?? ''));
const appendixHtml = computed(() => {
  const a = sanitize(article.value?.appendix ?? '');
  return isBlankHtml(a) ? '' : a;
});
// Re-validated on read so a stored off-platform URL never becomes a link
const socialLinks = computed(() =>
  SOCIAL_LINKS.flatMap((s) => {
    const href = parseSocialUrl(article.value?.[s.key], s.hosts);
    return href ? [{ ...s, href }] : [];
  }),
);

useMeta(() => ({
  title: article.value?.title ?? '',
  meta: {
    description: { name: 'description', content: article.value?.excerpt ?? '' },
    ogTitle: { property: 'og:title', content: article.value?.title ?? '' },
    ogImage: { property: 'og:image', content: article.value?.coverUrl || `${SITE_URL}brand/banner.png` },
  },
}));

async function load() {
  loading.value = true;
  related.value = [];
  try {
    await auth.whenReady();
    article.value = await getArticle(props.id);
  } catch (e) {
    console.error(e);
    article.value = null;
  } finally {
    loading.value = false;
  }
  if (article.value) {
    const { items } = await listPublished({ category: article.value.category, pageSize: 4 }).catch(
      () => ({ items: [] as Article[] }),
    );
    related.value = items.filter((a) => a.id !== props.id).slice(0, 3);
  }
}

async function share() {
  const url = window.location.href;
  if (navigator.share) {
    await navigator.share({ title: article.value?.title ?? '', url }).catch(() => {});
    return;
  }
  await copyToClipboard(url);
  $q.notify({ message: '已複製連結', icon: 'o_link' });
}

watch(() => props.id, load, { immediate: true });
</script>
