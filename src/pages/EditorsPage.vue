<template>
  <q-page class="team">
    <div class="ta-container">
      <div class="page-head">
        <h1 class="page-title">編輯群</h1>
        <q-space />
        <q-btn flat round dense icon="o_refresh" aria-label="重新整理" :loading="loading" @click="load" />
        <q-btn unelevated no-caps color="primary" icon="o_add" label="新增" @click="openForm()" />
      </div>

      <div v-if="loading && !editors.length" class="team__list">
        <q-skeleton v-for="n in 3" :key="n" height="112px" square />
      </div>
      <EmptyState v-else-if="!editors.length" icon="o_groups" label="尚未新增編輯" />
      <div v-else class="team__list">
        <div v-for="(e, i) in editors" :key="e.id" class="team-row">
          <EditorPhoto
            class="team-row__photo"
            :src="e.photo"
            :alt="e.name"
            :x="e.photoX"
            :y="e.photoY"
            :zoom="e.photoZoom"
          >
            <span class="ta-avatar ta-avatar--dark">{{ initial(e.name) }}</span>
          </EditorPhoto>
          <div class="team-row__body">
            <div class="team-row__name">
              {{ e.name }}
              <span v-if="e.title" class="team-row__title">{{ e.title }}</span>
            </div>
            <div class="team-row__bio">{{ e.bio || '—' }}</div>
          </div>
          <div class="team-row__actions">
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
              :disable="i === editors.length - 1 || reordering"
              @click="move(i, 1)"
            >
              <q-tooltip>下移</q-tooltip>
            </q-btn>
            <q-btn flat round dense size="sm" icon="o_edit" color="primary" @click="openForm(e)">
              <q-tooltip>編輯</q-tooltip>
            </q-btn>
            <q-btn
              flat
              round
              dense
              size="sm"
              icon="o_delete"
              color="negative"
              :loading="deleting === e.id"
              @click="remove(e)"
            >
              <q-tooltip>刪除</q-tooltip>
            </q-btn>
          </div>
        </div>
      </div>
    </div>

    <q-dialog v-model="formOpen" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="form-dialog">
        <div class="form-dialog__head">
          <div class="form-dialog__heading">{{ editingId ? '編輯資料' : '新增編輯' }}</div>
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
          <q-input v-model="form.name" outlined dense label="姓名" maxlength="60" autofocus />
          <q-input v-model="form.title" outlined dense label="職稱" maxlength="60" />
          <q-input
            v-model="form.bio"
            outlined
            type="textarea"
            label="介紹"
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
            :disable="!form.name.trim()"
            :loading="saving"
            @click="save"
          />
        </div>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useMeta, useQuasar } from 'quasar';
import EditorPhoto from '@/components/EditorPhoto.vue';
import EmptyState from '@/components/EmptyState.vue';
import PhotoField from '@/components/PhotoField.vue';
import {
  createEditor,
  deleteEditor,
  listEditors,
  reorderEditors,
  updateEditor,
} from '@/services/editors';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { initial } from '@/utils/format';
import type { Editor, EditorDraft } from '@/types/models';

useMeta({ title: '編輯群' });

const $q = useQuasar();
const auth = useAuthStore();

const editors = ref<Editor[]>([]);
const loading = ref(false);
const reordering = ref(false);
const deleting = ref('');

const formOpen = ref(false);
const editingId = ref('');
const saving = ref(false);
const form = reactive<EditorDraft>({
  name: '',
  title: '',
  bio: '',
  photo: '',
  photoX: 50,
  photoY: 50,
  photoZoom: 1,
});

async function load() {
  loading.value = true;
  try {
    editors.value = await listEditors();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '載入失敗') });
  } finally {
    loading.value = false;
  }
}

function openForm(e?: Editor) {
  editingId.value = e?.id ?? '';
  Object.assign(form, {
    name: e?.name ?? '',
    title: e?.title ?? '',
    bio: e?.bio ?? '',
    photo: e?.photo ?? '',
    photoX: e?.photoX ?? 50,
    photoY: e?.photoY ?? 50,
    photoZoom: e?.photoZoom ?? 1,
  });
  formOpen.value = true;
}

async function save() {
  const data: EditorDraft = {
    name: form.name.trim(),
    title: form.title.trim(),
    bio: form.bio.trim(),
    photo: form.photo.trim(),
    photoX: form.photoX,
    photoY: form.photoY,
    photoZoom: form.photoZoom,
  };
  if (!data.name) return;
  saving.value = true;
  try {
    const uid = auth.user?.uid ?? '';
    if (editingId.value) {
      await updateEditor(editingId.value, data, uid);
    } else {
      const order = editors.value.reduce((m, e) => Math.max(m, e.order + 1), 0);
      await createEditor(data, order, uid);
    }
    formOpen.value = false;
    await load();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '儲存失敗') });
  } finally {
    saving.value = false;
  }
}

async function move(i: number, dir: -1 | 1) {
  const list = [...editors.value];
  const [item] = list.splice(i, 1);
  list.splice(i + dir, 0, item!);
  const prev = editors.value;
  editors.value = list.map((e, idx) => ({ ...e, order: idx }));
  reordering.value = true;
  try {
    await reorderEditors(list.map((e) => e.id));
  } catch (e) {
    editors.value = prev;
    $q.notify({ type: 'negative', message: errorMessage(e, '排序失敗') });
  } finally {
    reordering.value = false;
  }
}

function remove(e: Editor) {
  $q.dialog({
    title: '刪除編輯',
    message: `確定要刪除「${e.name}」？`,
    cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
    ok: { unelevated: true, noCaps: true, label: '刪除', color: 'negative' },
  }).onOk(() => {
    void (async () => {
      deleting.value = e.id;
      try {
        await deleteEditor(e.id);
        editors.value = editors.value.filter((x) => x.id !== e.id);
      } catch (err) {
        $q.notify({ type: 'negative', message: errorMessage(err, '刪除失敗') });
      } finally {
        deleting.value = '';
      }
    })();
  });
}

onMounted(load);
</script>
