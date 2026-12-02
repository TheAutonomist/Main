<template>
  <q-page class="ae">
    <div v-if="loading" class="ae__loading"><q-spinner color="primary" size="32px" /></div>

    <div v-else-if="!article" class="ta-container">
      <EmptyState icon="o_search_off" label="找不到文章">
        <q-btn outline color="primary" no-caps label="編輯台" :to="{ name: 'editor' }" />
      </EmptyState>
    </div>

    <template v-else>
      <div class="ae-bar">
        <div class="ta-container ae-bar__inner">
          <q-btn
            flat
            dense
            no-caps
            icon="o_arrow_back"
            :label="$q.screen.gt.xs ? '編輯台' : undefined"
            :to="{ name: 'editor' }"
          />
          <StatusChip :status="article.status" />
          <span class="ae-bar__save" :class="{ 'is-dirty': dirty }">{{ saveLabel }}</span>
          <q-space />
          <q-btn
            flat
            dense
            no-caps
            icon="o_open_in_new"
            :label="$q.screen.gt.sm ? '預覽' : undefined"
            :href="previewHref"
            target="_blank"
          >
            <q-tooltip v-if="!$q.screen.gt.sm">預覽</q-tooltip>
          </q-btn>
          <q-btn
            outline
            dense
            no-caps
            color="primary"
            icon="o_save"
            class="ae-bar__btn"
            :label="$q.screen.gt.xs ? '儲存' : undefined"
            :disable="!dirty"
            :loading="busy === 'save'"
            @click="save"
          >
            <q-tooltip>⌘S / Ctrl+S</q-tooltip>
          </q-btn>
          <q-btn
            v-if="article.status !== 'published'"
            unelevated
            dense
            no-caps
            color="primary"
            icon="o_publish"
            class="ae-bar__btn"
            label="發布"
            :loading="busy === 'publish'"
            @click="publish"
          />
          <q-btn
            v-else
            outline
            dense
            no-caps
            color="primary"
            icon="o_unpublished"
            class="ae-bar__btn"
            :label="$q.screen.gt.xs ? '取消發布' : undefined"
            :loading="busy === 'unpublish'"
            @click="changeStatus('draft', 'unpublish')"
          />
        </div>
      </div>

      <div class="ta-container ae-grid">
        <main class="ae-main">
          <q-input
            v-model="form.title"
            borderless
            autogrow
            placeholder="標題"
            class="ae-title"
            maxlength="200"
          />
          <q-input
            v-model="form.subtitle"
            borderless
            autogrow
            placeholder="副標"
            class="ae-subtitle"
            maxlength="300"
          />
          <RichEditor
            v-model="form.content"
            placeholder="內文"
            min-height="56vh"
            :images="false"
          />
          <section class="ae-appendix">
            <div class="ae-panel__label">附錄</div>
            <RichEditor
              v-model="form.appendix"
              placeholder="圖表、資料來源等（選填）"
              min-height="160px"
            />
          </section>
        </main>

        <aside class="ae-side">
          <section class="ae-panel">
            <div class="ae-panel__label">分類</div>
            <div class="seg">
              <button
                v-for="c in CATEGORIES"
                :key="c.key"
                type="button"
                class="seg__item"
                :class="{ 'is-active': form.category === c.key }"
                @click="form.category = c.key"
              >
                {{ c.label }}
              </button>
            </div>
          </section>

          <section class="ae-panel">
            <div class="ae-panel__label">作者</div>
            <q-input v-model="form.authorName" dense outlined />
          </section>

          <section class="ae-panel">
            <div class="ae-panel__label">發布時間</div>
            <q-input
              v-model="publishedInput"
              type="datetime-local"
              dense
              outlined
              stack-label
              :clearable="article.status !== 'published'"
              :hint="publishedInput ? undefined : '發布時自動設定'"
            />
          </section>

          <section class="ae-panel">
            <div class="ae-panel__label">
              封面
              <q-space />
              <q-btn
                v-if="form.coverUrl"
                flat
                round
                dense
                size="sm"
                icon="o_close"
                aria-label="移除封面"
                @click="form.coverUrl = ''"
              />
            </div>
            <button type="button" class="ae-cover" @click="coverPicker = true">
              <img v-if="form.coverUrl" :src="form.coverUrl" alt="" />
              <q-icon v-else name="o_add_photo_alternate" size="32px" />
            </button>
          </section>

          <section class="ae-panel">
            <div class="ae-panel__label">
              摘要
              <q-space />
              <q-btn
                flat
                dense
                no-caps
                size="sm"
                icon="o_auto_fix_high"
                label="自動"
                @click="form.excerpt = makeExcerpt(form.content)"
              />
            </div>
            <q-input
              v-model="form.excerpt"
              type="textarea"
              dense
              outlined
              autogrow
              counter
              maxlength="200"
            />
          </section>

          <section class="ae-panel">
            <div class="ae-panel__label">社群連結</div>
            <q-input
              v-for="s in socialLinks"
              :key="s.key"
              v-model="form[s.key]"
              type="url"
              dense
              outlined
              hide-bottom-space
              maxlength="500"
              :placeholder="s.hint"
              :aria-label="s.label"
              :error="s.href === null"
              :error-message="`請輸入 ${s.label} 連結`"
            >
              <template #prepend>
                <q-icon :name="s.icon" size="18px">
                  <q-tooltip>{{ s.label }}</q-tooltip>
                </q-icon>
              </template>
              <template v-if="s.href" #append>
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  icon="o_open_in_new"
                  :aria-label="`開啟 ${s.label} 連結`"
                  :href="s.href"
                  target="_blank"
                  rel="noopener"
                />
              </template>
            </q-input>
          </section>

          <section class="ae-panel">
            <div class="ae-panel__label">資訊</div>
            <dl class="ae-info">
              <dt>網址</dt>
              <dd class="ae-info__url">
                <span>/articles/{{ article.id }}</span>
                <q-btn flat round dense size="xs" icon="o_content_copy" @click="copyUrl" />
              </dd>
              <dt>建立</dt>
              <dd>{{ formatDateTime(article.createdAt) || '—' }}</dd>
              <dt>更新</dt>
              <dd>{{ formatDateTime(article.updatedAt) || '—' }}</dd>
              <template v-if="article.sourceContributionId">
                <dt>來源</dt>
                <dd>
                  <router-link :to="{ name: 'contributions', query: { tab: 'review' } }">
                    投稿
                  </router-link>
                </dd>
              </template>
            </dl>
          </section>

          <section class="ae-panel">
            <div class="ae-panel__label">紀錄</div>
            <ol v-if="logs.length" class="ae-log">
              <li v-for="l in logs" :key="l.id">
                <span class="ae-log__action">{{ LOG_LABEL[l.action] ?? l.action }}</span>
                <span class="ae-log__by">{{ l.byName }}</span>
                <time>{{ formatDateTime(l.at) }}</time>
              </li>
            </ol>
            <div v-else class="ae-muted">—</div>
          </section>

          <section class="ae-panel ae-panel--actions">
            <q-btn
              v-if="article.status === 'archived'"
              flat
              no-caps
              icon="o_unarchive"
              label="還原為草稿"
              :loading="busy === 'restore'"
              @click="changeStatus('draft', 'restore')"
            />
            <q-btn
              v-else
              flat
              no-caps
              icon="o_archive"
              label="封存"
              :loading="busy === 'archive'"
              @click="changeStatus('archived', 'archive')"
            />
            <q-btn
              flat
              no-caps
              color="negative"
              icon="o_delete"
              label="刪除"
              :loading="busy === 'delete'"
              @click="remove"
            />
          </section>
        </aside>
      </div>

      <PhotoPicker v-model="coverPicker" :current="form.coverUrl" @select="(u) => (form.coverUrl = u)" />
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { copyToClipboard, useMeta, useQuasar } from 'quasar';
import EmptyState from '@/components/EmptyState.vue';
import PhotoPicker from '@/components/PhotoPicker.vue';
import RichEditor from '@/components/RichEditor.vue';
import StatusChip from '@/components/StatusChip.vue';
import { CATEGORIES, LOG_LABEL, SOCIAL_LINKS } from '@/constants';
import {
  deleteArticle,
  getArticle,
  listLogs,
  saveArticle,
  setArticleStatus,
  type ArticlePatch,
} from '@/services/articles';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { formatDateTime, formatTime, toLocalInput } from '@/utils/format';
import { isBlankHtml, makeExcerpt } from '@/utils/html';
import { parseSocialUrl } from '@/utils/url';
import type { Article, ArticleDraft, ArticleLog, ArticleStatus } from '@/types/models';

const props = defineProps<{ id: string }>();

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

type Busy = '' | 'save' | 'publish' | 'unpublish' | 'archive' | 'restore' | 'delete';

const article = ref<Article | null>(null);
const logs = ref<ArticleLog[]>([]);
const loading = ref(true);
const busy = ref<Busy>('');
const coverPicker = ref(false);
const savedAt = ref<Date | null>(null);

const emptyDraft = (): ArticleDraft => ({
  title: '',
  subtitle: '',
  category: 'commentary',
  content: '',
  appendix: '',
  excerpt: '',
  coverUrl: '',
  coverCaption: '',
  instagramUrl: '',
  threadsUrl: '',
  authorName: '',
});

const form = reactive<ArticleDraft>(emptyDraft());
const snapshot = ref('');
// Publish time as a datetime-local string; '' means "set on publish"
const publishedInput = ref<string | null>('');
const publishedSnapshot = ref('');

const pickDraft = (a: ArticleDraft): ArticleDraft => ({
  title: a.title,
  subtitle: a.subtitle,
  category: a.category,
  content: a.content,
  appendix: a.appendix,
  excerpt: a.excerpt,
  coverUrl: a.coverUrl,
  coverCaption: a.coverCaption,
  instagramUrl: a.instagramUrl,
  threadsUrl: a.threadsUrl,
  authorName: a.authorName,
});

// Normalized links: href is '' when empty, null when the URL is not on that platform
const socialLinks = computed(() =>
  SOCIAL_LINKS.map((s) => ({ ...s, href: parseSocialUrl(form[s.key], s.hosts) })),
);

const dirty = computed(
  () =>
    !!article.value &&
    (JSON.stringify(pickDraft(form)) !== snapshot.value ||
      (publishedInput.value ?? '') !== publishedSnapshot.value),
);

const saveLabel = computed(() => {
  if (busy.value === 'save') return '儲存中…';
  if (dirty.value) return '未儲存';
  if (savedAt.value) return `已儲存 ${formatTime(savedAt.value)}`;
  return '';
});

const previewHref = computed(
  () => router.resolve({ name: 'article', params: { id: props.id } }).href,
);

useMeta(() => ({ title: form.title ? `管理：${form.title}` : '管理文章' }));

function applyArticle(a: Article) {
  article.value = a;
  Object.assign(form, pickDraft(a));
  snapshot.value = JSON.stringify(pickDraft(a));
  publishedInput.value = publishedSnapshot.value = toLocalInput(a.publishedAt);
}

async function reload() {
  const a = await getArticle(props.id);
  if (a) applyArticle(a);
  logs.value = await listLogs(props.id).catch(() => []);
}

async function load() {
  loading.value = true;
  try {
    const a = await getArticle(props.id);
    if (a) {
      applyArticle(a);
      logs.value = await listLogs(props.id).catch(() => []);
    } else {
      article.value = null;
    }
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '無法載入') });
  } finally {
    loading.value = false;
  }
}

function prepared(): ArticlePatch {
  const d: ArticlePatch = pickDraft(form);
  d.title = d.title.trim();
  if (!d.excerpt.trim()) d.excerpt = makeExcerpt(d.content);
  // An emptied editor leaves markup like "<p><br></p>"; store it as no appendix
  if (isBlankHtml(d.appendix)) d.appendix = '';
  for (const s of socialLinks.value) d[s.key] = s.href ?? '';
  const input = publishedInput.value ?? '';
  if (input !== publishedSnapshot.value) {
    const date = input ? new Date(input) : null;
    // A published article must keep a publish time; ignore clearing or invalid input
    if (date ? !isNaN(date.getTime()) : article.value?.status !== 'published') {
      d.publishedAt = date;
    }
  }
  return d;
}

/** Blocks saving an invalid social link instead of silently dropping it */
function linksOk(): boolean {
  const bad = socialLinks.value.find((s) => s.href === null);
  if (!bad) return true;
  $q.notify({ type: 'warning', message: `${bad.label} 連結無效` });
  return false;
}

async function save() {
  if (!article.value || !dirty.value || busy.value) return;
  if (!linksOk()) return;
  busy.value = 'save';
  try {
    const d = prepared();
    await saveArticle(props.id, d, auth.actor);
    Object.assign(form, pickDraft(d));
    snapshot.value = JSON.stringify(pickDraft(d));
    savedAt.value = new Date();
    await reload();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '儲存失敗') });
  } finally {
    busy.value = '';
  }
}

function confirm(title: string, ok: string, color = 'primary', message?: string) {
  return new Promise<boolean>((resolve) => {
    $q.dialog({
      title,
      message: message ?? '',
      cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
      ok: { unelevated: true, noCaps: true, label: ok, color },
      persistent: false,
    })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false))
      .onDismiss(() => resolve(false));
  });
}

async function publish() {
  if (!article.value) return;
  if (!form.title.trim()) {
    $q.notify({ type: 'warning', message: '請輸入標題' });
    return;
  }
  if (!linksOk()) return;
  if (!(await confirm('發布文章？', '發布'))) return;
  busy.value = 'publish';
  try {
    const d = prepared();
    await setArticleStatus(article.value, 'published', auth.actor, d);
    savedAt.value = new Date();
    await reload();
    $q.notify({ type: 'positive', message: '已發布', icon: 'o_check' });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '發布失敗') });
  } finally {
    busy.value = '';
  }
}

async function changeStatus(status: ArticleStatus, kind: Busy) {
  if (!article.value) return;
  if (dirty.value && !linksOk()) return;
  if (kind === 'archive' && !(await confirm('封存文章？', '封存'))) return;
  if (kind === 'unpublish' && !(await confirm('取消發布？', '取消發布'))) return;
  busy.value = kind;
  try {
    await setArticleStatus(article.value, status, auth.actor, dirty.value ? prepared() : undefined);
    await reload();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    busy.value = '';
  }
}

async function remove() {
  if (!article.value) return;
  const ok = await confirm('刪除文章？', '刪除', 'negative', form.title || '（未命名）');
  if (!ok) return;
  busy.value = 'delete';
  try {
    await deleteArticle(props.id);
    snapshot.value = JSON.stringify(pickDraft(form));
    article.value = null;
    $q.notify({ message: '已刪除', icon: 'o_delete' });
    await router.replace({ name: 'editor' });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '刪除失敗') });
  } finally {
    busy.value = '';
  }
}

async function copyUrl() {
  await copyToClipboard(new URL(previewHref.value, window.location.origin).href);
  $q.notify({ message: '已複製連結', icon: 'o_link' });
}

function onKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    void save();
  }
}

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (dirty.value) e.preventDefault();
}

onBeforeRouteLeave(async () => {
  if (!dirty.value) return true;
  return confirm('尚未儲存', '離開', 'negative', '變更將會遺失');
});

onMounted(() => {
  window.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', onBeforeUnload);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  window.removeEventListener('beforeunload', onBeforeUnload);
});

watch(
  () => props.id,
  () => {
    Object.assign(form, emptyDraft());
    publishedInput.value = publishedSnapshot.value = '';
    savedAt.value = null;
    void load();
  },
  { immediate: true },
);
</script>
