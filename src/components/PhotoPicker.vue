<template>
  <q-dialog v-model="open" :maximized="$q.screen.lt.sm" @show="load()">
    <q-card class="picker">
      <div class="picker__head">
        <div class="picker__title">圖庫</div>
        <q-space />
        <q-btn flat round dense icon="o_refresh" :loading="loading" @click="load(true)">
          <q-tooltip>重新整理</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="o_upload" :href="PHOTO_REPO_URL" target="_blank">
          <q-tooltip>上傳至圖庫</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="o_close" v-close-popup />
      </div>

      <div class="picker__tools">
        <q-input v-model="filter" dense outlined clearable placeholder="搜尋">
          <template #prepend><q-icon name="o_search" /></template>
        </q-input>
        <q-input
          v-model="url"
          dense
          outlined
          :placeholder="URL_HINT"
          @keyup.enter="url && choose(url)"
        >
          <template #prepend><q-icon name="o_link" /></template>
          <template #append>
            <q-btn flat dense round icon="o_check" :disable="!url" @click="choose(url)" />
          </template>
        </q-input>
      </div>

      <div class="picker__grid">
        <template v-if="loading && !photos.length">
          <q-skeleton v-for="n in 8" :key="n" class="picker__skeleton" square />
        </template>
        <EmptyState v-else-if="error" icon="o_cloud_off" label="圖庫無法載入" />
        <EmptyState v-else-if="!filtered.length" icon="o_image" label="沒有圖片" />
        <template v-else>
          <button
            v-for="p in filtered"
            :key="p.path"
            type="button"
            class="picker__item"
            :class="{ 'is-current': p.url === current }"
            @click="choose(p.url)"
          >
            <img :src="p.url" :alt="p.name" loading="lazy" />
            <span>{{ p.path.replace(/^photos\//, '') }}</span>
          </button>
        </template>
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { PHOTO_REPO_URL } from '@/config/site';
import { fetchPhotos } from '@/services/photos';
import EmptyState from '@/components/EmptyState.vue';
import type { Photo } from '@/types/models';

// URL hint lives in script to avoid vue-tsc 3.3 mis-parsing "//" inside the template
const URL_HINT = 'https://';

defineProps<{ current?: string }>();
const open = defineModel<boolean>({ default: false });
const emit = defineEmits<{ select: [url: string] }>();

const photos = ref<Photo[]>([]);
const loading = ref(false);
const error = ref(false);
const filter = ref<string | null>('');
const url = ref('');

const filtered = computed(() => {
  const f = (filter.value ?? '').trim().toLowerCase();
  return f ? photos.value.filter((p) => p.path.toLowerCase().includes(f)) : photos.value;
});

async function load(force = false) {
  loading.value = true;
  error.value = false;
  try {
    photos.value = await fetchPhotos(force);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function choose(u: string) {
  emit('select', u.trim());
  url.value = '';
  open.value = false;
}
</script>
