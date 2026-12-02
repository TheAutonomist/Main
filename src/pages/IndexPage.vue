<template>
  <q-page class="home">
    <div class="ta-container">
      <header v-if="categoryKey" class="home__cat-head">
        <h1 class="home__cat-title">{{ CATEGORY_LABEL[categoryKey] }}</h1>
        <span v-if="count !== null" class="home__cat-count">{{ count }}</span>
      </header>

      <EmptyState v-if="invalid" icon="o_search_off" label="找不到分類">
        <q-btn outline color="primary" no-caps label="回首頁" :to="{ name: 'home' }" />
      </EmptyState>

      <template v-else-if="loading">
        <q-skeleton v-if="!categoryKey" class="home__lead-skeleton" square />
        <div class="home__grid">
          <div v-for="n in 6" :key="n" class="a-card">
            <q-skeleton class="a-card__media" square />
            <q-skeleton type="text" width="30%" />
            <q-skeleton type="text" height="28px" />
            <q-skeleton type="text" width="60%" />
          </div>
        </div>
      </template>

      <EmptyState v-else-if="error" icon="o_cloud_off" label="無法載入">
        <q-btn outline color="primary" no-caps icon="o_refresh" label="重試" @click="load" />
      </EmptyState>

      <EmptyState v-else-if="!items.length" icon="o_article" label="尚無文章" />

      <template v-else>
        <LeadStory v-if="lead" :article="lead" class="home__lead" />
        <div class="home__grid">
          <ArticleCard v-for="a in rest" :key="a.id" :article="a" />
        </div>
        <div v-if="!done" class="home__more">
          <q-btn
            outline
            no-caps
            color="primary"
            label="載入更多"
            :loading="loadingMore"
            @click="loadMore"
          />
        </div>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMeta } from 'quasar';
import ArticleCard from '@/components/ArticleCard.vue';
import EmptyState from '@/components/EmptyState.vue';
import LeadStory from '@/components/LeadStory.vue';
import { CATEGORY_LABEL, isCategory } from '@/constants';
import { countPublished, listPublished, type Cursor } from '@/services/articles';
import type { Article } from '@/types/models';

const props = defineProps<{ category?: string }>();

const categoryKey = computed(() => (isCategory(props.category) ? props.category : undefined));
const invalid = computed(() => props.category !== undefined && !categoryKey.value);

const items = ref<Article[]>([]);
const cursor = ref<Cursor>(null);
const done = ref(true);
const loading = ref(true);
const loadingMore = ref(false);
const error = ref(false);
const count = ref<number | null>(null);

/** On the home page the first article is the headline; category pages show everything as cards */
const lead = computed(() => (categoryKey.value ? null : (items.value[0] ?? null)));
const rest = computed(() => (lead.value ? items.value.slice(1) : items.value));

useMeta(() => ({ title: categoryKey.value ? CATEGORY_LABEL[categoryKey.value] : '' }));

async function load() {
  if (invalid.value) return;
  loading.value = true;
  error.value = false;
  count.value = null;
  try {
    const res = await listPublished({ category: categoryKey.value, pageSize: 13 });
    items.value = res.items;
    cursor.value = res.cursor;
    done.value = res.done;
    if (categoryKey.value) {
      count.value = await countPublished(categoryKey.value).catch(() => null);
    }
  } catch (e) {
    console.error(e);
    error.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  loadingMore.value = true;
  try {
    const res = await listPublished({
      category: categoryKey.value,
      pageSize: 12,
      after: cursor.value,
    });
    items.value.push(...res.items);
    cursor.value = res.cursor;
    done.value = res.done;
  } finally {
    loadingMore.value = false;
  }
}

watch(() => props.category, load, { immediate: true });
</script>
