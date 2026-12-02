<template>
  <q-page class="about-page">
    <ArcBanner>
      <div class="about-hero__en">The Autonomist</div>
      <CategoryLine class="about-hero__cats" />
    </ArcBanner>

    <div class="ta-container about">
      <nav class="about__cols">
        <router-link
          v-for="c in CATEGORIES"
          :key="c.key"
          class="about__col"
          :to="{ name: 'category', params: { category: c.key } }"
        >
          <span class="about__col-num">{{ counts[c.key] ?? '—' }}</span>
          <span class="about__col-label">{{ c.label }}</span>
        </router-link>
      </nav>

      <section class="about__content">
        <div v-if="auth.isStaff" class="about__tools">
          <template v-if="editing">
            <q-btn flat no-caps label="取消" color="grey-8" @click="editing = false" />
            <q-btn
              unelevated
              no-caps
              color="primary"
              icon="o_save"
              label="儲存"
              :loading="saving"
              @click="save"
            />
          </template>
          <q-btn v-else flat no-caps icon="o_edit" label="編輯" color="primary" @click="startEdit" />
        </div>

        <template v-if="editing">
          <RichEditor v-model="edit.content" min-height="320px" />
          <div class="about__fields">
            <q-input v-model="edit.email" outlined dense label="Email" type="email">
              <template #prepend><q-icon name="o_mail" /></template>
            </q-input>
            <q-input v-model="edit.instagram" outlined dense label="Instagram" :placeholder="IG_HINT">
              <template #prepend><q-icon name="o_photo_camera" /></template>
            </q-input>
          </div>
        </template>
        <template v-else>
          <q-skeleton v-if="loading" type="text" :count="4" />
          <div v-else-if="html" class="article-body" v-html="html" />
        </template>
      </section>

      <section v-if="editors.length || auth.isStaff" class="about__team">
        <div class="about__team-head">
          <h2 class="about__team-title">編輯群</h2>
          <q-btn
            v-if="auth.isStaff"
            flat
            no-caps
            dense
            icon="o_manage_accounts"
            label="管理"
            color="primary"
            :to="{ name: 'team' }"
          />
        </div>
        <div class="about__team-grid">
          <article v-for="e in editors" :key="e.id" class="editor-card">
            <EditorPhoto
              class="editor-card__photo"
              :src="e.photo"
              :alt="e.name"
              :x="e.photoX"
              :y="e.photoY"
              :zoom="e.photoZoom"
            >
              <span>{{ initial(e.name) }}</span>
            </EditorPhoto>
            <div class="editor-card__name">{{ e.name }}</div>
            <div v-if="e.title" class="editor-card__title">{{ e.title }}</div>
            <p v-if="e.bio" class="editor-card__bio">{{ e.bio }}</p>
          </article>
        </div>
      </section>

      <div v-if="!editing && (about.email || about.instagram)" class="about__contact">
        <a v-if="about.email" :href="`mailto:${about.email}`" class="about__link">
          <q-icon name="o_mail" /> {{ about.email }}
        </a>
        <a v-if="about.instagram" :href="about.instagram" target="_blank" rel="noopener" class="about__link">
          <q-icon name="o_photo_camera" /> Instagram
        </a>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useMeta, useQuasar } from 'quasar';
import ArcBanner from '@/components/ArcBanner.vue';
import CategoryLine from '@/components/CategoryLine.vue';
import EditorPhoto from '@/components/EditorPhoto.vue';
import RichEditor from '@/components/RichEditor.vue';
import { CATEGORIES } from '@/constants';
import { countPublished } from '@/services/articles';
import { listEditors } from '@/services/editors';
import { getAbout, saveAbout } from '@/services/site';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { initial } from '@/utils/format';
import { sanitize } from '@/utils/html';
import type { AboutContent, CategoryKey, Editor } from '@/types/models';

// URL hint lives in script to avoid vue-tsc 3.3 mis-parsing "//" inside the template
const IG_HINT = 'https://instagram.com/…';

useMeta({ title: '關於' });

const $q = useQuasar();
const auth = useAuthStore();

const about = reactive<AboutContent>({ content: '', email: '', instagram: '' });
const edit = reactive<AboutContent>({ content: '', email: '', instagram: '' });
const counts = reactive<Partial<Record<CategoryKey, number>>>({});
const editors = ref<Editor[]>([]);
const loading = ref(true);
const editing = ref(false);
const saving = ref(false);

const html = computed(() => sanitize(about.content));

function startEdit() {
  Object.assign(edit, about);
  editing.value = true;
}

async function save() {
  saving.value = true;
  try {
    const data = { ...edit, email: edit.email.trim(), instagram: edit.instagram.trim() };
    await saveAbout(data, auth.user?.uid ?? '');
    Object.assign(about, data);
    editing.value = false;
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '儲存失敗') });
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  Object.assign(about, await getAbout());
  loading.value = false;
  listEditors()
    .then((list) => (editors.value = list))
    .catch(() => {});
  await Promise.all(
    CATEGORIES.map(async (c) => {
      const n = await countPublished(c.key).catch(() => null);
      if (n !== null) counts[c.key] = n;
    }),
  );
});
</script>
