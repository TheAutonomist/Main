<template>
  <q-page class="vote-page">
    <ArcBanner size="md" class="vote-hero">
      <div class="poy-hero__kicker">年度人物票選</div>
      <h1 class="vote-hero__title">{{ poll?.title || '年度人物票選' }}</h1>
      <div v-if="poll" class="vote-hero__meta">
        <span class="vote-hero__phase" :class="`is-${phase}`">{{ POLL_STATUS_LABEL[phase] }}</span>
        <span v-if="poll.closesAt">截止 {{ formatDateTime(poll.closesAt) }}</span>
      </div>
      <template v-if="poll" #right>
        <span class="arc-banner__zh vote-hero__year">
          <span class="on-green">{{ String(poll.year).slice(0, 2) }}</span>
          <span class="on-white">{{ String(poll.year).slice(2) }}</span>
        </span>
      </template>
    </ArcBanner>

    <div class="ta-container vote">
      <div v-if="choices.length > 1" class="seg seg--sm vote__polls">
        <button
          v-for="p in choices"
          :key="p.id"
          type="button"
          class="seg__item"
          :class="{ 'is-active': p.id === poll?.id }"
          @click="select(p.id)"
        >
          {{ p.year }}
          <span v-if="sameYear(p)" class="seg__count">{{ p.title }}</span>
        </button>
      </div>

      <div v-if="loading || (loadingPoll && !nominees.length)" class="vote__grid">
        <div v-for="n in 3" :key="n" class="nominee">
          <q-skeleton type="circle" class="nominee__photo" />
          <q-skeleton type="text" width="50%" height="28px" />
          <q-skeleton type="text" :count="3" />
        </div>
      </div>

      <EmptyState v-else-if="error" icon="o_cloud_off" label="無法載入">
        <q-btn outline color="primary" no-caps icon="o_refresh" label="重試" @click="retry" />
      </EmptyState>

      <EmptyState v-else-if="!poll" icon="o_how_to_vote" label="目前沒有票選">
        <q-btn outline color="primary" no-caps label="歷屆年度人物" :to="{ name: 'person-of-the-year' }" />
      </EmptyState>

      <template v-else>
        <div v-if="phase === 'draft'" class="notice notice--warn">
          <q-icon name="o_visibility_off" /> 草稿預覽，尚未公開
        </div>
        <div v-else-if="phase === 'closed'" class="notice">
          <q-icon name="o_lock" />
          <span>投票已截止<template v-if="!showResults">，結果將隨年度人物公布</template></span>
          <span v-if="myVote" class="vote__mine-note">你投給了{{ myChoice?.name ?? '已移除的候選人' }}</span>
        </div>
        <div v-else-if="auth.isDisabled" class="notice notice--warn"><q-icon name="o_block" /> 帳號已停用</div>
        <div v-else-if="!auth.isSignedIn" class="notice">
          <q-icon name="o_how_to_vote" />
          <span>登入後即可投票，每個帳號一票</span>
          <q-space />
          <q-btn
            unelevated
            no-caps
            dense
            color="primary"
            label="登入投票"
            class="vote__login"
            :to="{ name: 'login', query: { redirect: route.fullPath } }"
          />
        </div>
        <div v-else-if="myVote" class="notice">
          <q-icon name="o_check_circle" />
          已投給{{ myChoice?.name ?? '已移除的候選人' }}，感謝參與
        </div>
        <div v-else class="notice"><q-icon name="o_how_to_vote" /> 每個帳號一票，投出後無法更改</div>

        <p v-if="poll.description" class="vote__desc">{{ poll.description }}</p>

        <div v-if="showResults" class="vote__total">
          共 <b>{{ total }}</b> 票<template v-if="phase === 'open'"> · 即時開票</template>
        </div>

        <EmptyState v-if="!nominees.length" icon="o_person_off" label="尚無候選人" />
        <div v-else class="vote__grid">
          <article
            v-for="n in ordered"
            :key="n.id"
            class="nominee"
            :class="{ 'is-mine': myVote === n.id, 'is-top': isTop(n) }"
          >
            <span v-if="isTop(n)" class="nominee__flag">最高票</span>
            <EditorPhoto
              class="nominee__photo"
              :src="n.photo"
              :alt="n.name"
              :x="n.photoX"
              :y="n.photoY"
              :zoom="n.photoZoom"
            >
              <span>{{ initial(n.name) }}</span>
            </EditorPhoto>
            <h2 class="nominee__name">{{ n.name }}</h2>
            <div v-if="n.title" class="nominee__title">{{ n.title }}</div>
            <p v-if="n.bio" class="nominee__bio">{{ n.bio }}</p>

            <div class="nominee__foot">
              <div v-if="showResults" class="nominee__result">
                <div class="nominee__bar"><span :style="{ width: `${share(n)}%` }" /></div>
                <div class="nominee__count">
                  <b>{{ share(n) }}<small>%</small></b><span>{{ tallies[n.id] ?? 0 }} 票</span>
                </div>
              </div>
              <q-btn
                v-if="canVote"
                unelevated
                no-caps
                color="primary"
                icon="o_how_to_vote"
                label="投票"
                class="full-width"
                :loading="voting === n.id"
                :disable="!!voting && voting !== n.id"
                @click="confirmVote(n)"
              />
              <div v-else-if="myVote === n.id" class="nominee__mine">
                <q-icon name="o_check_circle" size="18px" /> 你的選擇
              </div>
            </div>
          </article>
        </div>

        <div class="vote__foot">
          <router-link :to="{ name: 'person-of-the-year' }">
            歷屆年度人物 <q-icon name="o_east" size="16px" />
          </router-link>
          <q-btn
            v-if="auth.isStaff"
            flat
            no-caps
            dense
            icon="o_settings"
            label="管理"
            color="primary"
            :to="{ name: 'polls', query: { poll: poll.id } }"
          />
        </div>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMeta, useQuasar } from 'quasar';
import ArcBanner from '@/components/ArcBanner.vue';
import EditorPhoto from '@/components/EditorPhoto.vue';
import EmptyState from '@/components/EmptyState.vue';
import { POLL_STATUS_LABEL } from '@/constants';
import {
  castVote,
  getMyVote,
  getPoll,
  getTallies,
  listNominees,
  listPublicPolls,
  pollPhase,
  resultsPublic,
} from '@/services/polls';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { formatDateTime, initial } from '@/utils/format';
import type { Nominee, Poll } from '@/types/models';

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const polls = ref<Poll[]>([]);
/** A draft opened by staff through ?poll= (not in the public list) */
const preview = ref<Poll | null>(null);
const nominees = ref<Nominee[]>([]);
const tallies = ref<Record<string, number>>({});
/** undefined = not known yet, null = hasn't voted */
const myVote = ref<string | null | undefined>(undefined);
const loading = ref(true);
const loadingPoll = ref(false);
const error = ref(false);
const voting = ref('');
/** Re-evaluated every minute so a deadline passing while the page is open takes effect */
const now = ref(Date.now());
const timer = setInterval(() => (now.value = Date.now()), 60_000);
onBeforeUnmount(() => clearInterval(timer));
// Latest request wins when the selected poll or account changes mid-load
let pollSeq = 0;
let voteSeq = 0;

const choices = computed(() => (preview.value ? [preview.value, ...polls.value] : polls.value));

const poll = computed<Poll | null>(() => {
  const id = route.query.poll;
  const list = choices.value;
  return (
    list.find((p) => p.id === id) ??
    list.find((p) => pollPhase(p, now.value) === 'open') ??
    list[0] ??
    null
  );
});

const phase = computed(() => (poll.value ? pollPhase(poll.value, now.value) : 'draft'));
const showResults = computed(() => !!poll.value && resultsPublic(poll.value, now.value));
const myChoice = computed(() => nominees.value.find((n) => n.id === myVote.value) ?? null);

const canVote = computed(
  () =>
    phase.value === 'open' &&
    auth.isSignedIn &&
    auth.profileLoaded &&
    !!auth.profile &&
    !auth.isDisabled &&
    myVote.value === null,
);

const total = computed(() => nominees.value.reduce((sum, n) => sum + (tallies.value[n.id] ?? 0), 0));
const top = computed(() => Math.max(0, ...nominees.value.map((n) => tallies.value[n.id] ?? 0)));

/** Staff order while voting runs; by votes once results are final */
const ordered = computed(() => {
  if (!(showResults.value && phase.value === 'closed')) return nominees.value;
  return [...nominees.value].sort((a, b) => (tallies.value[b.id] ?? 0) - (tallies.value[a.id] ?? 0));
});

const share = (n: Nominee) =>
  total.value ? Math.round(((tallies.value[n.id] ?? 0) / total.value) * 1000) / 10 : 0;

const isTop = (n: Nominee) =>
  showResults.value && phase.value === 'closed' && top.value > 0 && (tallies.value[n.id] ?? 0) === top.value;

const sameYear = (p: Poll) => choices.value.some((o) => o.id !== p.id && o.year === p.year);

useMeta(() => ({ title: poll.value?.title || '年度人物票選' }));

function select(id: string) {
  void router.replace({ query: { poll: id } });
}

async function load() {
  loading.value = true;
  error.value = false;
  try {
    polls.value = await listPublicPolls();
    const id = route.query.poll;
    preview.value = null;
    if (typeof id === 'string' && id && !polls.value.some((p) => p.id === id)) {
      // Drafts are readable by staff only
      await auth.whenReady();
      if (auth.isStaff) preview.value = await getPoll(id).catch(() => null);
    }
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

async function retry() {
  const before = poll.value?.id;
  await load();
  // Same poll as before: the watcher won't fire, so fetch its nominees here
  if (!error.value && poll.value?.id === before) await loadPoll(poll.value);
}

async function loadPoll(p: Poll | null) {
  const seq = ++pollSeq;
  nominees.value = [];
  tallies.value = {};
  if (!p) return;
  loadingPoll.value = true;
  try {
    const list = await listNominees(p.id);
    // Counts can still be closed if this device's clock runs ahead of the server's
    const counts = resultsPublic(p, now.value) ? await getTallies(p.id).catch(() => ({})) : {};
    if (seq !== pollSeq) return;
    nominees.value = list;
    tallies.value = counts;
  } catch {
    if (seq === pollSeq) error.value = true;
  } finally {
    if (seq === pollSeq) loadingPoll.value = false;
  }
}

async function loadMyVote() {
  const seq = ++voteSeq;
  const p = poll.value;
  const uid = auth.user?.uid;
  myVote.value = undefined;
  if (!uid) return;
  if (!p || p.status === 'draft') {
    myVote.value = null;
    return;
  }
  const v = await getMyVote(p.id, uid).catch(() => null);
  if (seq === voteSeq) myVote.value = v;
}

function confirmVote(n: Nominee) {
  const p = poll.value;
  const uid = auth.user?.uid;
  if (!p || !uid) return;
  $q.dialog({
    title: '確認投票',
    message: `投給「${n.name}」？投出後無法更改。`,
    cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
    ok: { unelevated: true, noCaps: true, label: '投票', color: 'primary' },
  }).onOk(() => {
    void (async () => {
      voting.value = n.id;
      try {
        await castVote(p.id, uid, n.id);
        myVote.value = n.id;
        if (showResults.value) tallies.value = { ...tallies.value, [n.id]: (tallies.value[n.id] ?? 0) + 1 };
        $q.notify({ type: 'positive', message: '已投票', icon: 'o_check' });
      } catch (e) {
        // Already voted elsewhere, or the poll closed meanwhile: resync with the server
        $q.notify({ type: 'negative', message: errorMessage(e, '投票失敗') });
        await Promise.all([load(), loadMyVote()]);
      } finally {
        voting.value = '';
      }
    })();
  });
}

void load();
watch(
  () => [poll.value?.id, poll.value?.status] as const,
  () => void loadPoll(poll.value),
);
watch(
  () => [poll.value?.id, auth.user?.uid] as const,
  () => void loadMyVote(),
  { immediate: true },
);
// Counts become public when the deadline passes while the page is open
watch(showResults, (v, old) => {
  if (v && !old && poll.value) void loadPoll(poll.value);
});
</script>
