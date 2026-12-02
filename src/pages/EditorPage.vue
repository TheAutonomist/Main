<template>
  <q-page class="desk">
    <div class="ta-container">
      <div class="page-head">
        <h1 class="page-title">編輯台</h1>
        <q-space />
        <q-btn flat round dense icon="o_refresh" aria-label="重新整理" :loading="loading" @click="load" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="o_add"
          label="新增文章"
          :loading="creating"
          @click="create"
        />
      </div>

      <div class="stat-row">
        <button
          v-for="s in stats"
          :key="s.key"
          type="button"
          class="stat"
          :class="{ 'is-active': status === s.key }"
          @click="status = s.key"
        >
          <span class="stat__num">{{ s.count }}</span>
          <span class="stat__label">{{ s.label }}</span>
        </button>
        <router-link
          class="stat stat--link"
          :class="{ 'has-pending': (pending ?? 0) > 0 }"
          :to="{ name: 'contributions', query: { tab: 'review' } }"
        >
          <span class="stat__num">{{ pending ?? '—' }}</span>
          <span class="stat__label">待審投稿 <q-icon name="o_east" size="14px" /></span>
        </router-link>
      </div>

      <div class="filter-row">
        <q-input
          v-model="search"
          dense
          outlined
          clearable
          placeholder="搜尋標題、作者"
          class="filter-row__search"
        >
          <template #prepend><q-icon name="o_search" /></template>
        </q-input>
        <q-select
          v-model="category"
          dense
          outlined
          clearable
          emit-value
          map-options
          :options="categoryOptions"
          label="分類"
          class="filter-row__select"
        />
      </div>

      <q-table
        flat
        class="ta-table"
        row-key="id"
        :rows="filtered"
        :columns="columns"
        :loading="loading"
        :grid="$q.screen.lt.md"
        :pagination="{ rowsPerPage: 20, sortBy: 'updatedAt', descending: true }"
        :rows-per-page-options="[20, 50, 0]"
        no-data-label="沒有文章"
        @row-click="(_e: Event, row: Article) => open(row)"
      >
        <template #body-cell-title="p">
          <q-td :props="p" class="cell-title">
            <div class="cell-title__main">{{ p.row.title || '（未命名）' }}</div>
            <div v-if="p.row.subtitle" class="cell-title__sub">{{ p.row.subtitle }}</div>
          </q-td>
        </template>
        <template #body-cell-status="p">
          <q-td :props="p"><StatusChip :status="p.row.status" /></q-td>
        </template>
        <template #body-cell-actions="p">
          <q-td :props="p" class="cell-actions">
            <q-btn
              v-if="p.row.status === 'published'"
              flat
              round
              dense
              size="sm"
              icon="o_visibility"
              :to="{ name: 'article', params: { id: p.row.id } }"
              @click.stop
            >
              <q-tooltip>檢視</q-tooltip>
            </q-btn>
            <q-btn
              flat
              round
              dense
              size="sm"
              icon="o_edit"
              :to="{ name: 'article-editor', params: { id: p.row.id } }"
              @click.stop
            >
              <q-tooltip>管理</q-tooltip>
            </q-btn>
          </q-td>
        </template>

        <template #item="p">
          <router-link
            class="desk-card"
            :to="{ name: 'article-editor', params: { id: p.row.id } }"
          >
            <div class="desk-card__top">
              <span class="ta-kicker">{{ CATEGORY_LABEL[p.row.category as CategoryKey] }}</span>
              <StatusChip :status="p.row.status" />
            </div>
            <div class="desk-card__title">{{ p.row.title || '（未命名）' }}</div>
            <div class="desk-card__meta">
              <span>{{ p.row.authorName }}</span>
              <span>{{ formatDateTime(p.row.updatedAt) }}</span>
            </div>
          </router-link>
        </template>
      </q-table>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMeta, useQuasar, type QTableColumn } from 'quasar';
import StatusChip from '@/components/StatusChip.vue';
import { ARTICLE_STATUS_LABEL, CATEGORIES, CATEGORY_LABEL } from '@/constants';
import { createArticle, listAllArticles } from '@/services/articles';
import { countPending } from '@/services/contributions';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { formatDateTime } from '@/utils/format';
import type { Article, ArticleStatus, CategoryKey } from '@/types/models';

useMeta({ title: '編輯台' });

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

const articles = ref<Article[]>([]);
const pending = ref<number | null>(null);
const loading = ref(false);
const creating = ref(false);
const status = ref<ArticleStatus | 'all'>('all');
const search = ref<string | null>('');
const category = ref<CategoryKey | null>(null);

const categoryOptions = CATEGORIES.map((c) => ({ label: c.label, value: c.key }));

const stats = computed(() => {
  const n = (s: ArticleStatus) => articles.value.filter((a) => a.status === s).length;
  return [
    { key: 'all' as const, label: '全部', count: articles.value.length },
    ...(['draft', 'published', 'archived'] as ArticleStatus[]).map((s) => ({
      key: s,
      label: ARTICLE_STATUS_LABEL[s],
      count: n(s),
    })),
  ];
});

const filtered = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase();
  return articles.value.filter(
    (a) =>
      (status.value === 'all' || a.status === status.value) &&
      (!category.value || a.category === category.value) &&
      (!q || a.title.toLowerCase().includes(q) || a.authorName.toLowerCase().includes(q)),
  );
});

const columns: QTableColumn<Article>[] = [
  { name: 'title', label: '標題', field: 'title', align: 'left', sortable: true },
  {
    name: 'category',
    label: '分類',
    field: (a) => CATEGORY_LABEL[a.category],
    align: 'left',
    sortable: true,
  },
  { name: 'status', label: '狀態', field: 'status', align: 'left', sortable: true },
  { name: 'author', label: '作者', field: 'authorName', align: 'left', sortable: true },
  {
    name: 'updatedAt',
    label: '更新',
    field: (a) => a.updatedAt?.toMillis() ?? 0,
    format: (_v, a) => formatDateTime(a.updatedAt),
    align: 'left',
    sortable: true,
  },
  { name: 'actions', label: '', field: 'id', align: 'right' },
];

async function load() {
  loading.value = true;
  try {
    const [list, count] = await Promise.all([listAllArticles(), countPending().catch(() => null)]);
    articles.value = list;
    pending.value = count;
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '無法載入') });
  } finally {
    loading.value = false;
  }
}

function open(a: Article) {
  void router.push({ name: 'article-editor', params: { id: a.id } });
}

async function create() {
  creating.value = true;
  try {
    const id = await createArticle(auth.actor, category.value ? { category: category.value } : {});
    await router.push({ name: 'article-editor', params: { id } });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    creating.value = false;
  }
}

onMounted(load);
</script>
