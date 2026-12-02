<template>
  <div class="rich">
    <q-editor
      ref="editorRef"
      v-model="model"
      class="rich__editor"
      content-class="article-body rich__content"
      toolbar-bg="white"
      toolbar-text-color="grey-9"
      :toolbar="toolbar"
      :definitions="definitions"
      :placeholder="placeholder"
      :min-height="minHeight"
      @paste="onPaste"
    />
    <PhotoPicker v-if="images" v-model="pickerOpen" @select="insertImage" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useQuasar, type QEditor } from 'quasar';
import PhotoPicker from '@/components/PhotoPicker.vue';
import { cleanPastedHtml, escapeHtml, textToHtml } from '@/utils/html';

const props = withDefaults(
  defineProps<{ placeholder?: string; minHeight?: string; images?: boolean }>(),
  { placeholder: '', minHeight: '50vh', images: true },
);
const model = defineModel<string>({ required: true });

const $q = useQuasar();
const editorRef = ref<QEditor | null>(null);
const pickerOpen = ref(false);

const heading = computed(() => ({
  label: $q.screen.lt.md ? '' : '段落',
  icon: 'o_title',
  list: 'no-icons',
  options: ['p', 'h2', 'h3'],
}));

const toolbar = computed(() => {
  const insert = props.images ? ['link', 'image'] : ['link'];
  return $q.screen.lt.md
    ? [
        [heading.value],
        ['bold', 'italic', 'underline'],
        ['quote', 'unordered', 'ordered'],
        insert,
        ['undo', 'redo'],
      ]
    : [
        [heading.value],
        ['bold', 'italic', 'underline', 'strike'],
        ['quote', 'unordered', 'ordered', 'hr'],
        insert,
        ['removeFormat'],
        ['undo', 'redo'],
        ['viewsource', 'fullscreen'],
      ];
});

const definitions = {
  image: {
    tip: '插入圖片',
    icon: 'o_image',
    handler: () => {
      pickerOpen.value = true;
    },
  },
};

function insertImage(url: string) {
  if (!url) return;
  editorRef.value?.runCmd(
    'insertHTML',
    `<figure><img src="${escapeHtml(url)}" alt=""></figure><p><br></p>`,
  );
}

function onPaste(e: ClipboardEvent) {
  const data = e.clipboardData;
  if (!data) return;
  const html = data.getData('text/html');
  const text = data.getData('text/plain');
  if (!html && !text) return;
  e.preventDefault();
  editorRef.value?.runCmd(
    'insertHTML',
    html ? cleanPastedHtml(html, props.images) : textToHtml(text),
  );
}
</script>
