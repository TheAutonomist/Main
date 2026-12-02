<template>
  <q-page class="contrib">
    <div class="ta-container">
      <div class="page-head">
        <h1 class="page-title">{{ tab === 'review' ? '投稿審核' : '投稿' }}</h1>
      </div>

      <q-tabs
        :model-value="tab"
        dense
        no-caps
        align="left"
        class="contrib__tabs"
        active-color="primary"
        indicator-color="primary"
        @update:model-value="setTab"
      >
        <q-tab name="new" icon="o_edit" label="撰寫" />
        <q-tab name="mine" icon="o_folder_open" label="我的投稿">
          <q-badge v-if="mine.length" color="grey-6" floating>{{ mine.length }}</q-badge>
        </q-tab>
        <q-tab v-if="auth.isStaff" name="review" icon="o_fact_check" label="審核">
          <q-badge v-if="pendingCount" color="primary" floating>{{ pendingCount }}</q-badge>
        </q-tab>
      </q-tabs>

      <div v-if="tab === 'new'" class="contrib-form">
        <div v-if="auth.isDisabled" class="notice notice--warn">
          <q-icon name="o_block" /> 帳號已停用
        </div>
        <q-form v-else class="contrib-form__grid" @submit="submit">
          <div class="contrib-form__main">
            <div class="seg">
              <button
                v-for="c in CATEGORIES"
                :key="c.key"
                type="button"
                class="seg__item"
                :class="{ 'is-active': draft.category === c.key }"
                @click="draft.category = c.key"
              >
                {{ c.label }}
              </button>
            </div>
            <q-input
              v-model="draft.title"
              outlined
              label="標題"
              maxlength="200"
              class="contrib-form__title"
              :rules="[required]"
              lazy-rules
            />
            <q-input
              v-model="draft.content"
              outlined
              type="textarea"
              label="內文"
              autogrow
              counter
              maxlength="50000"
              class="contrib-form__content"
              :input-style="{ minHeight: $q.screen.lt.sm ? '300px' : '420px' }"
              :rules="[required]"
              lazy-rules
            />
          </div>
          <aside class="contrib-form__side">
            <q-input v-model="draft.penName" outlined dense label="署名" maxlength="60" />
            <q-input
              v-model="draft.contact"
              outlined
              dense
              type="email"
              label="聯絡信箱"
              maxlength="120"
            />
            <q-input
              v-model="draft.links"
              outlined
              dense
              type="textarea"
              autogrow
              label="附件連結"
              :placeholder="URL_HINT"
              maxlength="2000"
            />
            <q-btn
              type="submit"
              unelevated
              no-caps
              color="primary"
              icon="o_send"
              label="送出"
              class="full-width"
              :loading="submitting"
            />
          </aside>
        </q-form>
      </div>

      <div v-else-if="tab === 'mine'" class="contrib-list">
        <div v-if="loadingMine" class="contrib-list__loading"><q-spinner color="primary" /></div>
        <EmptyState v-else-if="!mine.length" icon="o_edit_note" label="尚無投稿">
          <q-btn outline no-caps color="primary" label="撰寫" @click="setTab('new')" />
        </EmptyState>
        <template v-else>
          <article v-for="c in mine" :key="c.id" class="c-item">
            <div class="c-item__top">
              <span class="ta-kicker">{{ CATEGORY_LABEL[c.category] }}</span>
              <StatusChip :status="c.status" />
            </div>
            <h3 class="c-item__title">{{ c.title }}</h3>
            <p class="c-item__preview">{{ c.content }}</p>
            <div v-if="c.status === 'rejected' && c.reviewNote" class="c-item__note">
              <q-icon name="o_chat_bubble_outline" /> {{ c.reviewNote }}
            </div>
            <div class="c-item__foot">
              <time>{{ formatDateTime(c.createdAt) }}</time>
              <q-space />
              <q-btn
                v-if="c.status === 'accepted' && readable[c.articleId]"
                flat
                dense
                no-caps
                color="primary"
                icon-right="o_east"
                label="閱讀"
                :to="{ name: 'article', params: { id: c.articleId } }"
              />
              <q-btn
                v-if="c.status === 'pending'"
                flat
                dense
                no-caps
                color="grey-8"
                icon="o_undo"
                label="撤回"
                @click="withdraw(c)"
              />
            </div>
          </article>
        </template>
      </div>

      <div v-else-if="tab === 'review' && auth.isStaff" class="contrib-list">
        <div class="seg seg--sm">
          <button
            v-for="f in reviewFilters"
            :key="f.key"
            type="button"
            class="seg__item"
            :class="{ 'is-active': reviewFilter === f.key }"
            @click="reviewFilter = f.key"
          >
            {{ f.label }} <span class="seg__count">{{ f.count }}</span>
          </button>
        </div>

        <div v-if="loadingAll" class="contrib-list__loading"><q-spinner color="primary" /></div>
        <EmptyState v-else-if="!reviewItems.length" icon="o_inbox" label="沒有投稿" />
        <template v-else>
          <article
            v-for="c in reviewItems"
            :key="c.id"
            class="c-item c-item--review"
            :class="{ 'is-open': expanded === c.id }"
          >
            <button type="button" class="c-item__head" @click="toggle(c.id)">
              <div class="c-item__top">
                <span class="ta-kicker">{{ CATEGORY_LABEL[c.category] }}</span>
                <StatusChip :status="c.status" />
              </div>
              <h3 class="c-item__title">{{ c.title }}</h3>
              <div class="c-item__byline">
                <span>{{ c.penName || '—' }}</span>
                <span>{{ c.authorEmail }}</span>
                <time>{{ formatDateTime(c.createdAt) }}</time>
              </div>
              <q-icon class="c-item__chev" name="o_expand_more" size="22px" />
            </button>

            <div v-if="expanded === c.id" class="c-item__body">
              <div class="c-item__content">{{ c.content }}</div>
              <dl class="c-item__extra">
                <template v-if="c.contact">
                  <dt>聯絡</dt>
                  <dd><a :href="`mailto:${c.contact}`">{{ c.contact }}</a></dd>
                </template>
                <template v-if="c.links">
                  <dt>附件</dt>
                  <dd>
                    <a
                      v-for="l in linkList(c.links)"
                      :key="l"
                      :href="l"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {{ l }}
                    </a>
                  </dd>
                </template>
                <template v-if="c.reviewedBy">
                  <dt>審核</dt>
                  <dd>{{ c.reviewedBy }}・{{ formatDateTime(c.reviewedAt) }}</dd>
                </template>
                <template v-if="c.reviewNote">
                  <dt>備註</dt>
                  <dd>{{ c.reviewNote }}</dd>
                </template>
              </dl>
              <div class="c-item__actions">
                <template v-if="c.status === 'pending'">
                  <q-btn
                    flat
                    no-caps
                    color="negative"
                    icon="o_close"
                    label="不採用"
                    :loading="acting === c.id + ':reject'"
                    @click="reject(c)"
                  />
                  <q-btn
                    unelevated
                    no-caps
                    color="primary"
                    icon="o_check"
                    label="採用並建立草稿"
                    :loading="acting === c.id + ':accept'"
                    @click="accept(c)"
                  />
                </template>
                <q-btn
                  v-else-if="c.status === 'accepted' && c.articleId"
                  outline
                  no-caps
                  color="primary"
                  icon="o_edit"
                  label="管理文章"
                  :to="{ name: 'article-editor', params: { id: c.articleId } }"
                />
                <q-btn
                  v-else-if="c.status === 'rejected'"
                  flat
                  no-caps
                  icon="o_replay"
                  label="重新審核"
                  :loading="acting === c.id + ':reopen'"
                  @click="reopen(c)"
                />
              </div>
            </div>
          </article>
        </template>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMeta, useQuasar } from 'quasar';
import EmptyState from '@/components/EmptyState.vue';
import StatusChip from '@/components/StatusChip.vue';
import { CATEGORIES, CATEGORY_LABEL, CONTRIBUTION_STATUS_LABEL } from '@/constants';
import { getArticle } from '@/services/articles';
import {
  acceptContribution,
  listAllContributions,
  listMyContributions,
  rejectContribution,
  reopenContribution,
  submitContribution,
  withdrawContribution,
  type ContributionInput,
} from '@/services/contributions';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { formatDateTime } from '@/utils/format';
import type { Contribution, ContributionStatus } from '@/types/models';

// URL hint lives in script to avoid vue-tsc 3.3 mis-parsing "//" inside the template
const URL_HINT = 'https://';

type Tab = 'new' | 'mine' | 'review';
type ReviewFilter = ContributionStatus | 'all';

const DRAFT_KEY = 'autonomist:contribution-draft';

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const tab = computed<Tab>(() => {
  const t = route.query.tab;
  if (t === 'mine') return 'mine';
  if (t === 'review' && auth.isStaff) return 'review';
  return 'new';
});

useMeta(() => ({ title: tab.value === 'review' ? '投稿審核' : '投稿' }));

function setTab(t: Tab) {
  void router.replace({ query: t === 'new' ? {} : { tab: t } });
}

// ── Compose ─────────────────────────────────────────
const blank = (): ContributionInput => ({
  title: '',
  category: 'letters',
  content: '',
  penName: auth.displayName,
  contact: auth.user?.email ?? '',
  links: '',
});

function readDraft(): ContributionInput {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return { ...blank(), ...(JSON.parse(raw) as Partial<ContributionInput>) };
  } catch {
    /* Browser storage unavailable */
  }
  return blank();
}

const draft = reactive<ContributionInput>(readDraft());
const submitting = ref(false);

watch(
  draft,
  (v) => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(v));
    } catch {
      /* Browser storage unavailable */
    }
  },
  { deep: true },
);

const required = (v: string) => !!v?.trim() || '必填';

async function submit() {
  if (!auth.user) return;
  submitting.value = true;
  try {
    await submitContribution({ ...draft }, { uid: auth.user.uid, email: auth.user.email ?? '' });
    Object.assign(draft, blank());
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* Browser storage unavailable */
    }
    $q.notify({ type: 'positive', message: '已送出', icon: 'o_check' });
    setTab('mine');
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '送出失敗') });
  } finally {
    submitting.value = false;
  }
}

// ── My contributions ─────────────────────────────────────
const mine = ref<Contribution[]>([]);
const loadingMine = ref(false);
const readable = reactive<Record<string, boolean>>({});

async function loadMine() {
  if (!auth.user) return;
  loadingMine.value = true;
  try {
    mine.value = await listMyContributions(auth.user.uid);
    await Promise.all(
      mine.value
        .filter((c) => c.status === 'accepted' && c.articleId && !(c.articleId in readable))
        .map(async (c) => {
          const a = await getArticle(c.articleId).catch(() => null);
          readable[c.articleId] = a?.status === 'published';
        }),
    );
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '無法載入') });
  } finally {
    loadingMine.value = false;
  }
}

function withdraw(c: Contribution) {
  $q.dialog({
    title: '撤回投稿？',
    message: c.title,
    cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
    ok: { unelevated: true, noCaps: true, label: '撤回', color: 'negative' },
  }).onOk(async () => {
    try {
      await withdrawContribution(c.id);
      mine.value = mine.value.filter((x) => x.id !== c.id);
    } catch (e) {
      $q.notify({ type: 'negative', message: errorMessage(e) });
    }
  });
}

// ── Review ─────────────────────────────────────────
const all = ref<Contribution[]>([]);
const loadingAll = ref(false);
const reviewFilter = ref<ReviewFilter>('pending');
const expanded = ref<string | null>(null);
const acting = ref('');

const pendingCount = computed(() => all.value.filter((c) => c.status === 'pending').length);

const reviewFilters = computed(() => [
  ...(['pending', 'accepted', 'rejected'] as ContributionStatus[]).map((s) => ({
    key: s as ReviewFilter,
    label: s === 'pending' ? '待審' : CONTRIBUTION_STATUS_LABEL[s],
    count: all.value.filter((c) => c.status === s).length,
  })),
  { key: 'all' as ReviewFilter, label: '全部', count: all.value.length },
]);

const reviewItems = computed(() =>
  reviewFilter.value === 'all'
    ? all.value
    : all.value.filter((c) => c.status === reviewFilter.value),
);

async function loadAll() {
  if (!auth.isStaff) return;
  loadingAll.value = true;
  try {
    all.value = await listAllContributions();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '無法載入') });
  } finally {
    loadingAll.value = false;
  }
}

function toggle(id: string) {
  expanded.value = expanded.value === id ? null : id;
}

const linkList = (s: string) =>
  s
    .split(/\s+/)
    .map((l) => l.trim())
    .filter((l) => /^https?:\/\//i.test(l));

function patchLocal(id: string, patch: Partial<Contribution>) {
  all.value = all.value.map((c) => (c.id === id ? { ...c, ...patch } : c));
}

async function accept(c: Contribution) {
  acting.value = `${c.id}:accept`;
  try {
    const articleId = await acceptContribution(c, auth.actor);
    patchLocal(c.id, { status: 'accepted', articleId, reviewedBy: auth.displayName });
    await router.push({ name: 'article-editor', params: { id: articleId } });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    acting.value = '';
  }
}

function reject(c: Contribution) {
  $q.dialog({
    title: '不採用',
    message: c.title,
    prompt: { model: '', type: 'textarea', outlined: true, label: '備註（投稿者可見）' },
    cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
    ok: { unelevated: true, noCaps: true, label: '送出', color: 'negative' },
  }).onOk(async (note: string) => {
    acting.value = `${c.id}:reject`;
    try {
      await rejectContribution(c.id, note ?? '', auth.actor);
      patchLocal(c.id, { status: 'rejected', reviewNote: note ?? '', reviewedBy: auth.displayName });
    } catch (e) {
      $q.notify({ type: 'negative', message: errorMessage(e) });
    } finally {
      acting.value = '';
    }
  });
}

async function reopen(c: Contribution) {
  acting.value = `${c.id}:reopen`;
  try {
    await reopenContribution(c.id);
    patchLocal(c.id, { status: 'pending', reviewNote: '' });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    acting.value = '';
  }
}

// ── Loading ─────────────────────────────────────────
watch(
  () => [auth.user?.uid, auth.isStaff] as const,
  () => {
    void loadMine();
    void loadAll();
  },
  { immediate: true },
);
</script>
