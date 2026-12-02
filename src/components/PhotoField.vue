<template>
  <div class="photo-field">
    <div class="photo-field__adjust">
      <EditorPhoto
        class="photo-field__preview"
        :src="photo"
        :x="x"
        :y="y"
        :zoom="zoom"
        adjustable
        @move="(nx, ny) => ((x = nx), (y = ny))"
      >
        <q-icon name="o_person" size="56px" />
      </EditorPhoto>
      <template v-if="photo">
        <div class="photo-field__zoom">
          <q-icon name="o_zoom_out" size="18px" />
          <q-slider v-model="zoom" :min="1" :max="3" :step="0.05" dense color="primary" />
          <q-icon name="o_zoom_in" size="18px" />
        </div>
        <div class="photo-field__hint">
          拖曳照片調整位置
          <q-btn flat dense no-caps size="sm" color="primary" label="重設" @click="resetPosition" />
        </div>
      </template>
    </div>
    <div class="photo-field__btns">
      <q-btn
        outline
        no-caps
        dense
        color="primary"
        icon="o_upload"
        label="上傳照片"
        :loading="processing"
        @click="fileInput?.click()"
      />
      <q-btn
        flat
        no-caps
        dense
        color="primary"
        icon="o_photo_library"
        label="從圖庫選擇"
        @click="pickerOpen = true"
      />
      <q-btn v-if="photo" flat no-caps dense color="grey-8" label="移除" @click="setPhoto('')" />
    </div>
    <input ref="fileInput" type="file" accept="image/*" hidden @change="onFile" />
    <PhotoPicker v-model="pickerOpen" :current="photo" @select="setPhoto" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useQuasar } from 'quasar';
import EditorPhoto from '@/components/EditorPhoto.vue';
import PhotoPicker from '@/components/PhotoPicker.vue';
import { resizePhotoDataUrl } from '@/utils/image';

/** Circular portrait input: upload or library photo plus drag-to-position and zoom */
const photo = defineModel<string>('photo', { required: true });
const x = defineModel<number>('x', { required: true });
const y = defineModel<number>('y', { required: true });
const zoom = defineModel<number>('zoom', { required: true });

const $q = useQuasar();
const pickerOpen = ref(false);
const processing = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

function resetPosition() {
  x.value = 50;
  y.value = 50;
  zoom.value = 1;
}

function setPhoto(url: string) {
  photo.value = url;
  resetPosition();
}

async function onFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  processing.value = true;
  try {
    setPhoto(await resizePhotoDataUrl(file));
  } catch {
    $q.notify({ type: 'negative', message: '無法讀取圖片' });
  } finally {
    processing.value = false;
  }
}
</script>
