<template>
  <q-page class="poy-admin">
    <div class="ta-container">
      <div class="page-head">
        <h1 class="page-title">投票管理</h1>
        <q-space />
        <q-btn flat round dense icon="o_refresh" aria-label="重新整理" :loading="loading" @click="load" />
        <q-btn unelevated no-caps color="primary" icon="o_add" label="新增投票" @click="openPollForm()" />
      </div>

      <q-skeleton v-if="loading && !polls.length" height="320px" square />
      <EmptyState v-else-if="error" icon="o_cloud_off" label="無法載入">
        <q-btn outline color="primary" no-caps icon="o_refresh" label="重試" @click="load" />
      </EmptyState>
      <EmptyState v-else-if="!polls.length" icon="o_how_to_vote" label="尚未建立投票">
        <q-btn outline no-caps color="primary" icon="o_add" label="新增投票" @click="openPollForm()" />
      </EmptyState>

      <template v-else>
        <div v-if="polls.length > 1" class="seg seg--sm poll-picker">
          <button
            v-for="p in polls"
            :key="p.id"
            type="button"
            class="seg__item"
            :class="{ 'is-active': p.id === poll?.id }"
            @click="select(p.id)"
          >
            {{ p.title.includes(String(p.year)) ? p.title : `${p.year} ${p.title}` }}
            <span class="seg__count">{{ POLL_STATUS_LABEL[pollPhase(p, now)] }}</span>
          </button>
        </div>

        <section v-if="poll" class="poll-panel">
          <header class="poll-panel__head">
            <div class="poll-panel__year">{{ poll.year }}</div>
            <div class="poll-panel__id">
              <h2 class="poll-panel__title">{{ poll.title }}</h2>
              <div class="poll-panel__meta">
                <StatusChip :status="phase" />
                <span>{{ poll.closesAt ? `截止 ${formatDateTime(poll.closesAt)}` : '未設截止時間' }}</span>
                <span>結果{{ RESULTS_LABEL[poll.results] }}</span>
              </div>
            </div>
            <div class="poll-panel__total">
              <span class="poll-panel__total-num">{{ total }}</span>
              <span class="poll-panel__total-label">票</span>
            </div>
          </header>

          <div class="poll-panel__actions">
            <q-btn
              v-if="poll.status === 'draft'"
              unelevated
              no-caps
              color="primary"
              icon="o_how_to_vote"
              label="開放投票"
              :loading="busy"
              @click="openVoting"
            />
            <q-btn
              v-else-if="poll.status === 'open'"
              outline
              no-caps
              color="primary"
              icon="o_lock"
              label="截止投票"
              :loading="busy"
              @click="closeVoting"
            />
            <q-btn
              v-else
              outline
              no-caps
              color="primary"
              icon="o_lock_open"
              label="重新開放"
              :loading="busy"
              @click="openVoting"
            />
            <q-btn flat no-caps color="primary" icon="o_tune" label="設定" @click="openPollForm(poll)" />
            <q-btn
              flat
              no-caps
              color="primary"
              icon="o_visibility"
              :label="poll.status === 'draft' ? '預覽' : '檢視'"
              :to="{ name: 'vote', query: { poll: poll.id } }"
            />
            <q-space />
            <q-btn
              v-if="poll.status !== 'draft'"
              flat
              no-caps
              color="grey-8"
              icon="o_undo"
              label="退回草稿"
              :disable="busy"
              @click="toDraft"
            />
            <q-btn flat no-caps color="negative" icon="o_delete" label="刪除" :disable="busy" @click="removePoll" />
          </div>

          <p v-if="poll.description" class="poll-panel__desc">{{ poll.description }}</p>

          <div class="poll-panel__section">
            <h3 class="poll-panel__section-title">候選人 <span>{{ nominees.length }}</span></h3>
            <q-space />
            <q-btn flat no-caps dense color="primary" icon="o_person_add" label="新增候選人" @click="openNomineeForm()" />
          </div>

          <div v-if="loadingNominees && !nominees.length" class="poy-admin__list">
            <q-skeleton v-for="n in 3" :key="n" height="88px" square />
          </div>
          <EmptyState v-else-if="!nominees.length" icon="o_person_add" label="尚無候選人" />
          <div v-else class="poy-admin__list">
            <div v-for="(n, i) in nominees" :key="n.id" class="admin-row" :class="{ 'is-top': isTop(n) }">
              <EditorPhoto
                class="admin-row__photo"
                :src="n.photo"
                :alt="n.name"
                :x="n.photoX"
                :y="n.photoY"
                :zoom="n.photoZoom"
              >
                <span class="ta-avatar ta-avatar--dark">{{ initial(n.name) }}</span>
              </EditorPhoto>
              <div class="admin-row__body">
                <div class="admin-row__name">
                  {{ n.name }}
                  <span v-if="n.title" class="admin-row__title">{{ n.title }}</span>
                </div>
                <div class="admin-row__bar"><span :style="{ width: `${share(n)}%` }" /></div>
              </div>
              <div class="admin-row__count">
                <b>{{ tallies[n.id] ?? 0 }}</b> 票
                <span>{{ share(n) }}%</span>
              </div>
              <div class="admin-row__actions">
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  icon="o_arrow_upward"
                  :disable="i === 0 || reordering"
                  @click="move(i, -1)"
                >
                  <q-tooltip>上移</q-tooltip>
                </q-btn>
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  icon="o_arrow_downward"
                  :disable="i === nominees.length - 1 || reordering"
                  @click="move(i, 1)"
                >
                  <q-tooltip>下移</q-tooltip>
                </q-btn>
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  icon="o_military_tech"
                  :loading="promoting === n.id"
                  @click="makeHonoree(n)"
                >
                  <q-tooltip>設為年度人物</q-tooltip>
                </q-btn>
                <q-btn flat round dense size="sm" icon="o_edit" color="primary" @click="openNomineeForm(n)">
                  <q-tooltip>編輯</q-tooltip>
                </q-btn>
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  icon="o_delete"
                  color="negative"
                  :loading="deleting === n.id"
                  @click="removeNominee(n)"
                >
                  <q-tooltip>刪除</q-tooltip>
                </q-btn>
              </div>
            </div>
          </div>
        </section>
      </template>
    </div>

    <!-- Poll settings -->
    <q-dialog v-model="pollFormOpen" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="form-dialog">
        <div class="form-dialog__head">
          <div class="form-dialog__heading">{{ editingPollId ? '投票設定' : '新增投票' }}</div>
          <q-space />
          <q-btn flat round dense icon="o_close" v-close-popup />
        </div>
        <div class="form-dialog__body">
          <div class="form-dialog__row">
            <q-input
              v-model.number="pollForm.year"
              outlined
              dense
              type="number"
              label="年度"
              :min="2000"
              :max="2100"
              :error="!yearValid"
              hide-bottom-space
              @update:model-value="syncTitle"
            />
            <q-input
              v-model="pollForm.closesAt"
              outlined
              dense
              type="datetime-local"
              label="截止時間"
              stack-label
              clearable
              @clear="pollForm.closesAt = ''"
            />
          </div>
          <q-input v-model="pollForm.title" outlined dense label="標題" maxlength="100" />
          <q-input
            v-model="pollForm.description"
            outlined
            type="textarea"
            label="說明"
            maxlength="5000"
            counter
            autogrow
            input-style="min-height: 96px"
          />
          <div class="form-dialog__label">票數公開</div>
          <div class="seg seg--sm">
            <button
              v-for="r in POLL_RESULTS"
              :key="r.value"
              type="button"
              class="seg__item"
              :class="{ 'is-active': pollForm.results === r.value }"
              @click="pollForm.results = r.value"
            >
              {{ r.label }}
            </button>
          </div>
        </div>
        <div class="form-dialog__foot">
          <q-btn flat no-caps label="取消" color="grey-8" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="o_save"
            label="儲存"
            :disable="!pollForm.title.trim() || !yearValid"
            :loading="savingPoll"
            @click="savePoll"
          />
        </div>
      </q-card>
    </q-dialog>

    <!-- Nominee -->
    <q-dialog v-model="nomineeFormOpen" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="form-dialog">
        <div class="form-dialog__head">
          <div class="form-dialog__heading">{{ editingNomineeId ? '編輯候選人' : '新增候選人' }}</div>
          <q-space />
          <q-btn flat round dense icon="o_close" v-close-popup />
        </div>
        <div class="form-dialog__body">
          <PhotoField
            v-model:photo="nomineeForm.photo"
            v-model:x="nomineeForm.photoX"
            v-model:y="nomineeForm.photoY"
            v-model:zoom="nomineeForm.photoZoom"
          />
          <q-input v-model="nomineeForm.name" outlined dense label="姓名" maxlength="60" autofocus />
          <q-input v-model="nomineeForm.title" outlined dense label="身分" maxlength="100" />
          <q-input
            v-model="nomineeForm.bio"
            outlined
            type="textarea"
            label="提名理由"
            maxlength="2000"
            counter
            autogrow
            input-style="min-height: 120px"
          />
        </div>
        <div class="form-dialog__foot">
          <q-btn flat no-caps label="取消" color="grey-8" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="o_save"
            label="儲存"
            :disable="!nomineeForm.name.trim()"
            :loading="savingNominee"
            @click="saveNominee"
          />
        </div>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMeta, useQuasar } from 'quasar';
import EditorPhoto from '@/components/EditorPhoto.vue';
import EmptyState from '@/components/EmptyState.vue';
import PhotoField from '@/components/PhotoField.vue';
import StatusChip from '@/components/StatusChip.vue';
import { POLL_RESULTS, POLL_STATUS_LABEL } from '@/constants';
import { createHonoree } from '@/services/honorees';
import {
  createNominee,
  createPoll,
  deleteNominee,
  deletePoll,
  getTallies,
  listAllPolls,
  listNominees,
  pollPhase,
  reorderNominees,
  setPollStatus,
  updateNominee,
  updatePoll,
} from '@/services/polls';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { formatDateTime, initial, toLocalInput } from '@/utils/format';
import { textToHtml } from '@/utils/html';
import type { Nominee, NomineeDraft, Poll, PollResults, PollStatus } from '@/types/models';

useMeta({ title: '投票管理' });

const RESULTS_LABEL = Object.fromEntries(POLL_RESULTS.map((r) => [r.value, r.label])) as Record<
  PollResults,
  string
>;

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const uid = () => auth.user?.uid ?? '';

const polls = ref<Poll[]>([]);
const nominees = ref<Nominee[]>([]);
const tallies = ref<Record<string, number>>({});
const loading = ref(false);
const loadingNominees = ref(false);
const error = ref(false);
const busy = ref(false);
const reordering = ref(false);
const deleting = ref('');
const promoting = ref('');

const now = ref(Date.now());
const timer = setInterval(() => (now.value = Date.now()), 30_000);
onBeforeUnmount(() => clearInterval(timer));
let nomineeSeq = 0;

const poll = computed<Poll | null>(
  () => polls.value.find((p) => p.id === route.query.poll) ?? polls.value[0] ?? null,
);
const phase = computed<PollStatus>(() => (poll.value ? pollPhase(poll.value, now.value) : 'draft'));
const total = computed(() => nominees.value.reduce((s, n) => s + (tallies.value[n.id] ?? 0), 0));
const top = computed(() => Math.max(0, ...nominees.value.map((n) => tallies.value[n.id] ?? 0)));

const share = (n: Nominee) =>
  total.value ? Math.round(((tallies.value[n.id] ?? 0) / total.value) * 1000) / 10 : 0;
const isTop = (n: Nominee) => top.value > 0 && (tallies.value[n.id] ?? 0) === top.value;
const deadlinePassed = (p: Poll) => !!p.closesAt && p.closesAt.toMillis() <= Date.now();

function select(id: string) {
  void router.replace({ query: { poll: id } });
}

function ask(title: string, message: string, ok: string, color = 'primary') {
  return new Promise<boolean>((resolve) => {
    $q.dialog({
      title,
      message,
      cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
      ok: { unelevated: true, noCaps: true, label: ok, color },
    })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false));
  });
}

async function load() {
  loading.value = true;
  error.value = false;
  try {
    polls.value = await listAllPolls();
    await loadNominees();
  } catch (e) {
    error.value = !polls.value.length;
    $q.notify({ type: 'negative', message: errorMessage(e, '載入失敗') });
  } finally {
    loading.value = false;
  }
}

async function loadNominees() {
  const seq = ++nomineeSeq;
  const p = poll.value;
  if (!p) {
    nominees.value = [];
    tallies.value = {};
    return;
  }
  loadingNominees.value = true;
  try {
    const [list, counts] = await Promise.all([listNominees(p.id), getTallies(p.id)]);
    if (seq !== nomineeSeq) return;
    nominees.value = list;
    tallies.value = counts;
  } catch (e) {
    if (seq === nomineeSeq) $q.notify({ type: 'negative', message: errorMessage(e, '載入失敗') });
  } finally {
    if (seq === nomineeSeq) loadingNominees.value = false;
  }
}

watch(
  () => poll.value?.id,
  (id, old) => {
    if (id !== old && !loading.value) {
      nominees.value = [];
      tallies.value = {};
      void loadNominees();
    }
  },
);

/** Replace one poll in the list after a write */
function patchPoll(id: string, patch: Partial<Poll>) {
  polls.value = polls.value.map((p) => (p.id === id ? { ...p, ...patch } : p));
}

// ── Status ───────────────────────────────────────────

async function changeStatus(status: PollStatus) {
  const p = poll.value;
  if (!p) return;
  busy.value = true;
  try {
    await setPollStatus(p.id, status, uid());
    patchPoll(p.id, { status });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    busy.value = false;
  }
}

async function openVoting() {
  const p = poll.value;
  if (!p) return;
  if (!nominees.value.length) {
    $q.notify({ type: 'warning', message: '請先新增候選人' });
    return;
  }
  if (deadlinePassed(p)) {
    $q.notify({ type: 'warning', message: '截止時間已過，請先修改' });
    openPollForm(p);
    return;
  }
  const ok = await ask(
    p.status === 'draft' ? '開放投票' : '重新開放',
    p.status === 'draft'
      ? '開放後投票頁面即公開，登入的帳號都能投票。'
      : '重新開放後可繼續投票，已投出的票會保留。',
    '開放',
  );
  if (ok) await changeStatus('open');
}

async function closeVoting() {
  if (await ask('截止投票', '截止後無法再投票。', '截止')) await changeStatus('closed');
}

async function toDraft() {
  if (await ask('退回草稿', '投票頁面將不再公開，已投出的票會保留。', '退回')) {
    await changeStatus('draft');
  }
}

async function removePoll() {
  const p = poll.value;
  if (!p) return;
  const ok = await ask(
    '刪除投票',
    `確定要刪除「${p.title}」？候選人與票數將一併刪除，無法復原。`,
    '刪除',
    'negative',
  );
  if (!ok) return;
  busy.value = true;
  try {
    await deletePoll(p.id);
    polls.value = polls.value.filter((x) => x.id !== p.id);
    void router.replace({ query: {} });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '刪除失敗') });
  } finally {
    busy.value = false;
  }
}

// ── Poll settings ────────────────────────────────────

const pollFormOpen = ref(false);
const editingPollId = ref('');
const savingPoll = ref(false);
const pollForm = reactive({
  year: new Date().getFullYear(),
  title: '',
  description: '',
  /** datetime-local value in local time ('' = no deadline) */
  closesAt: '' as string | null,
  results: 'closed' as PollResults,
});
const yearValid = computed(
  () => Number.isInteger(pollForm.year) && pollForm.year >= 2000 && pollForm.year <= 2100,
);
const defaultTitle = (year: number | string) => `${year} 年度人物票選`;

function openPollForm(p?: Poll) {
  editingPollId.value = p?.id ?? '';
  const year = p?.year ?? new Date().getFullYear();
  Object.assign(pollForm, {
    year,
    title: p?.title ?? defaultTitle(year),
    description: p?.description ?? '',
    closesAt: toLocalInput(p?.closesAt),
    results: p?.results ?? 'closed',
  });
  pollFormOpen.value = true;
}

/** Keep an untouched default title in step with the year */
let lastYear = pollForm.year;
watch(pollFormOpen, (open) => {
  if (open) lastYear = pollForm.year;
});
function syncTitle(v: string | number | null) {
  if (pollForm.title === defaultTitle(lastYear)) pollForm.title = defaultTitle(v ?? '');
  lastYear = Number(v);
}

async function savePoll() {
  if (!pollForm.title.trim() || !yearValid.value) return;
  const closesAt = pollForm.closesAt ? new Date(pollForm.closesAt) : null;
  if (closesAt && Number.isNaN(closesAt.getTime())) {
    $q.notify({ type: 'warning', message: '截止時間格式錯誤' });
    return;
  }
  const data = {
    year: pollForm.year,
    title: pollForm.title.trim(),
    description: pollForm.description.trim(),
    results: pollForm.results,
    closesAt,
  };
  savingPoll.value = true;
  try {
    if (editingPollId.value) {
      await updatePoll(editingPollId.value, data, uid());
    } else {
      const id = await createPoll(data, uid());
      await router.replace({ query: { poll: id } });
    }
    pollFormOpen.value = false;
    await load();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '儲存失敗') });
  } finally {
    savingPoll.value = false;
  }
}

// ── Nominees ─────────────────────────────────────────

const nomineeFormOpen = ref(false);
const editingNomineeId = ref('');
const savingNominee = ref(false);
const blankNominee = (): NomineeDraft => ({
  name: '',
  title: '',
  bio: '',
  photo: '',
  photoX: 50,
  photoY: 50,
  photoZoom: 1,
});
const nomineeForm = reactive<NomineeDraft>(blankNominee());

function openNomineeForm(n?: Nominee) {
  editingNomineeId.value = n?.id ?? '';
  Object.assign(nomineeForm, blankNominee());
  if (n) {
    Object.assign(nomineeForm, {
      name: n.name,
      title: n.title,
      bio: n.bio,
      photo: n.photo,
      photoX: n.photoX,
      photoY: n.photoY,
      photoZoom: n.photoZoom,
    });
  }
  nomineeFormOpen.value = true;
}

async function saveNominee() {
  const p = poll.value;
  if (!p || !nomineeForm.name.trim()) return;
  const data: NomineeDraft = {
    ...nomineeForm,
    name: nomineeForm.name.trim(),
    title: nomineeForm.title.trim(),
    bio: nomineeForm.bio.trim(),
    photo: nomineeForm.photo.trim(),
  };
  savingNominee.value = true;
  try {
    if (editingNomineeId.value) {
      await updateNominee(p.id, editingNomineeId.value, data, uid());
    } else {
      const order = nominees.value.reduce((m, n) => Math.max(m, n.order + 1), 0);
      await createNominee(p.id, data, order, uid());
    }
    nomineeFormOpen.value = false;
    await loadNominees();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '儲存失敗') });
  } finally {
    savingNominee.value = false;
  }
}

async function move(i: number, dir: -1 | 1) {
  const p = poll.value;
  if (!p) return;
  const list = [...nominees.value];
  const [item] = list.splice(i, 1);
  list.splice(i + dir, 0, item!);
  const prev = nominees.value;
  nominees.value = list.map((n, idx) => ({ ...n, order: idx }));
  reordering.value = true;
  try {
    await reorderNominees(p.id, list.map((n) => n.id));
  } catch (e) {
    nominees.value = prev;
    $q.notify({ type: 'negative', message: errorMessage(e, '排序失敗') });
  } finally {
    reordering.value = false;
  }
}

async function removeNominee(n: Nominee) {
  const p = poll.value;
  if (!p) return;
  const votes = tallies.value[n.id] ?? 0;
  const ok = await ask(
    '刪除候選人',
    votes
      ? `「${n.name}」已有 ${votes} 票，刪除後票數一併移除。確定要刪除？`
      : `確定要刪除「${n.name}」？`,
    '刪除',
    'negative',
  );
  if (!ok) return;
  deleting.value = n.id;
  try {
    await deleteNominee(p.id, n.id);
    nominees.value = nominees.value.filter((x) => x.id !== n.id);
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '刪除失敗') });
  } finally {
    deleting.value = '';
  }
}

/** Start a 年度人物 draft from a nominee, then continue editing it in 年度人物管理 */
async function makeHonoree(n: Nominee) {
  const p = poll.value;
  if (!p) return;
  const ok = await ask(
    '設為年度人物',
    `以「${n.name}」建立 ${p.year} 年度人物草稿？`,
    '建立',
  );
  if (!ok) return;
  promoting.value = n.id;
  try {
    const id = await createHonoree(
      {
        year: p.year,
        name: n.name,
        title: n.title,
        citation: textToHtml(n.bio),
        articleId: '',
        pollId: p.id,
        published: false,
        photo: n.photo,
        photoX: n.photoX,
        photoY: n.photoY,
        photoZoom: n.photoZoom,
      },
      uid(),
    );
    await router.push({ name: 'honorees', query: { edit: id } });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    promoting.value = '';
  }
}

void load();
</script>
