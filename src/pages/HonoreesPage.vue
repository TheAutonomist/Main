<template>
  <q-page class="poy-admin">
    <div class="ta-container">
      <div class="page-head">
        <h1 class="page-title">年度人物</h1>
        <q-space />
        <q-btn flat round dense icon="o_open_in_new" aria-label="檢視頁面" :to="{ name: 'person-of-the-year' }">
          <q-tooltip>檢視頁面</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="o_refresh" aria-label="重新整理" :loading="loading" @click="load" />
        <q-btn unelevated no-caps color="primary" icon="o_add" label="新增" @click="openForm()" />
      </div>

      <div v-if="loading && !honorees.length" class="poy-admin__list">
        <q-skeleton v-for="n in 3" :key="n" height="104px" square />
      </div>
      <EmptyState v-else-if="error" icon="o_cloud_off" label="無法載入">
        <q-btn outline color="primary" no-caps icon="o_refresh" label="重試" @click="load" />
      </EmptyState>
      <EmptyState v-else-if="!honorees.length" icon="o_military_tech" label="尚未新增年度人物">
        <q-btn outline no-caps color="primary" icon="o_how_to_vote" label="從票選建立" :to="{ name: 'polls' }" />
      </EmptyState>
      <div v-else class="poy-admin__list">
        <div v-for="h in honorees" :key="h.id" class="admin-row">
          <div class="admin-row__year">{{ h.year }}</div>
          <EditorPhoto
            class="admin-row__photo"
            :src="h.photo"
            :alt="h.name"
            :x="h.photoX"
            :y="h.photoY"
            :zoom="h.photoZoom"
          >
            <span class="ta-avatar ta-avatar--dark">{{ initial(h.name) }}</span>
          </EditorPhoto>
          <div class="admin-row__body">
            <div class="admin-row__name">
              {{ h.name }}
              <span v-if="h.title" class="admin-row__title">{{ h.title }}</span>
            </div>
            <div class="admin-row__text">{{ htmlToText(h.citation) || '—' }}</div>
          </div>
          <StatusChip :status="h.published ? 'published' : 'draft'" />
          <div class="admin-row__actions">
            <q-btn
              flat
              round
              dense
              size="sm"
              :icon="h.published ? 'o_unpublished' : 'o_publish'"
              :loading="toggling === h.id"
              @click="togglePublished(h)"
            >
              <q-tooltip>{{ h.published ? '取消發布' : '發布' }}</q-tooltip>
            </q-btn>
            <q-btn
              v-if="h.published"
              flat
              round
              dense
              size="sm"
              icon="o_visibility"
              :to="{ name: 'person-of-the-year', params: { year: String(h.year) } }"
            >
              <q-tooltip>檢視</q-tooltip>
            </q-btn>
            <q-btn flat round dense size="sm" icon="o_edit" color="primary" @click="openForm(h)">
              <q-tooltip>編輯</q-tooltip>
            </q-btn>
            <q-btn
              flat
              round
              dense
              size="sm"
              icon="o_delete"
              color="negative"
              :loading="deleting === h.id"
              @click="remove(h)"
            >
              <q-tooltip>刪除</q-tooltip>
            </q-btn>
          </div>
        </div>
      </div>
    </div>

    <q-dialog v-model="formOpen" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="form-dialog form-dialog--wide">
        <div class="form-dialog__head">
          <div class="form-dialog__heading">{{ editingId ? '編輯年度人物' : '新增年度人物' }}</div>
          <q-space />
          <q-btn flat round dense icon="o_close" v-close-popup />
        </div>

        <div class="form-dialog__body">
          <PhotoField
            v-model:photo="form.photo"
            v-model:x="form.photoX"
            v-model:y="form.photoY"
            v-model:zoom="form.photoZoom"
          />
          <div class="form-dialog__row">
            <q-input
              v-model.number="form.year"
              outlined
              dense
              type="number"
              label="年度"
              :min="2000"
              :max="2100"
              :error="!yearValid"
              hide-bottom-space
            />
            <q-input v-model="form.name" outlined dense label="姓名" maxlength="60" />
          </div>
          <q-input v-model="form.title" outlined dense label="身分" maxlength="100" />
          <div class="form-dialog__label">介紹</div>
          <RichEditor v-model="form.citation" :images="false" min-height="220px" />
          <div class="form-dialog__row">
            <q-select
              v-model="form.articleId"
              outlined
              dense
              clearable
              emit-value
              map-options
              use-input
              input-debounce="0"
              label="專題文章"
              :options="articleOptions"
              :loading="loadingOptions"
              @filter="filterArticles"
              @clear="form.articleId = ''"
            />
            <q-select
              v-model="form.pollId"
              outlined
              dense
              clearable
              emit-value
              map-options
              label="來源票選"
              :options="pollOptions"
              :loading="loadingOptions"
              @clear="form.pollId = ''"
            />
          </div>
        </div>

        <div class="form-dialog__foot">
          <q-toggle v-model="form.published" label="發布" color="primary" />
          <q-space />
          <q-btn flat no-caps label="取消" color="grey-8" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="o_save"
            label="儲存"
            :disable="!form.name.trim() || !yearValid"
            :loading="saving"
            @click="save"
          />
        </div>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMeta, useQuasar } from 'quasar';
import EditorPhoto from '@/components/EditorPhoto.vue';
import EmptyState from '@/components/EmptyState.vue';
import PhotoField from '@/components/PhotoField.vue';
import RichEditor from '@/components/RichEditor.vue';
import StatusChip from '@/components/StatusChip.vue';
import { listAllArticles } from '@/services/articles';
import {
  createHonoree,
  deleteHonoree,
  listAllHonorees,
  setHonoreePublished,
  updateHonoree,
} from '@/services/honorees';
import { listAllPolls } from '@/services/polls';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { initial } from '@/utils/format';
import { htmlToText, isBlankHtml } from '@/utils/html';
import type { Honoree, HonoreeDraft } from '@/types/models';

interface Option {
  label: string;
  value: string;
}

useMeta({ title: '年度人物管理' });

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const honorees = ref<Honoree[]>([]);
const loading = ref(false);
const error = ref(false);
const deleting = ref('');
const toggling = ref('');

const formOpen = ref(false);
const editingId = ref('');
const saving = ref(false);
const blank = (): HonoreeDraft => ({
  year: new Date().getFullYear(),
  name: '',
  title: '',
  citation: '',
  articleId: '',
  pollId: '',
  published: false,
  photo: '',
  photoX: 50,
  photoY: 50,
  photoZoom: 1,
});
const form = reactive<HonoreeDraft>(blank());
const yearValid = computed(
  () => Number.isInteger(form.year) && form.year >= 2000 && form.year <= 2100,
);

// Pickers for the linked article and poll, loaded the first time the form opens
const allArticles = ref<Option[]>([]);
const articleOptions = ref<Option[]>([]);
const pollOptions = ref<Option[]>([]);
const loadingOptions = ref(false);
let optionsLoaded = false;

async function loadOptions() {
  if (optionsLoaded) return;
  loadingOptions.value = true;
  try {
    const [articles, polls] = await Promise.all([listAllArticles(), listAllPolls()]);
    allArticles.value = articles
      .filter((a) => a.status === 'published')
      .map((a) => ({ label: a.title || '（未命名）', value: a.id }));
    articleOptions.value = allArticles.value;
    pollOptions.value = polls.map((p) => ({
      label: p.title.includes(String(p.year)) ? p.title : `${p.year} ${p.title}`,
      value: p.id,
    }));
    optionsLoaded = true;
  } catch {
    // The pickers stay empty; saving still works
  } finally {
    loadingOptions.value = false;
  }
}

function filterArticles(val: string, update: (fn: () => void) => void) {
  update(() => {
    const q = val.trim().toLowerCase();
    articleOptions.value = q
      ? allArticles.value.filter((o) => o.label.toLowerCase().includes(q))
      : allArticles.value;
  });
}

async function load() {
  loading.value = true;
  error.value = false;
  try {
    honorees.value = await listAllHonorees();
  } catch (e) {
    error.value = !honorees.value.length;
    $q.notify({ type: 'negative', message: errorMessage(e, '載入失敗') });
  } finally {
    loading.value = false;
  }
}

function openForm(h?: Honoree) {
  editingId.value = h?.id ?? '';
  const { id: _id, updatedAt: _u, ...draft } = h ?? { id: '', updatedAt: null, ...blank() };
  Object.assign(form, draft);
  formOpen.value = true;
  void loadOptions();
}

async function save() {
  if (!form.name.trim() || !yearValid.value) return;
  const data: HonoreeDraft = {
    ...form,
    name: form.name.trim(),
    title: form.title.trim(),
    citation: isBlankHtml(form.citation) ? '' : form.citation,
    articleId: form.articleId ?? '',
    pollId: form.pollId ?? '',
    photo: form.photo.trim(),
  };
  saving.value = true;
  try {
    const uid = auth.user?.uid ?? '';
    if (editingId.value) await updateHonoree(editingId.value, data, uid);
    else await createHonoree(data, uid);
    formOpen.value = false;
    await load();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '儲存失敗') });
  } finally {
    saving.value = false;
  }
}

async function togglePublished(h: Honoree) {
  toggling.value = h.id;
  try {
    await setHonoreePublished(h.id, !h.published, auth.user?.uid ?? '');
    h.published = !h.published;
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    toggling.value = '';
  }
}

function remove(h: Honoree) {
  $q.dialog({
    title: '刪除年度人物',
    message: `確定要刪除 ${h.year} 年度人物「${h.name}」？`,
    cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
    ok: { unelevated: true, noCaps: true, label: '刪除', color: 'negative' },
  }).onOk(() => {
    void (async () => {
      deleting.value = h.id;
      try {
        await deleteHonoree(h.id);
        honorees.value = honorees.value.filter((x) => x.id !== h.id);
      } catch (err) {
        $q.notify({ type: 'negative', message: errorMessage(err, '刪除失敗') });
      } finally {
        deleting.value = '';
      }
    })();
  });
}

onMounted(async () => {
  await load();
  // Arriving from 投票管理 with a freshly created draft: open it for editing
  const edit = route.query.edit;
  if (typeof edit === 'string') {
    const h = honorees.value.find((x) => x.id === edit);
    if (h) openForm(h);
    void router.replace({ query: {} });
  }
});
</script>
