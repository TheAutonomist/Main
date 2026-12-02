<template>
  <div
    class="editor-photo"
    :class="{ 'is-adjustable': adjustable, 'is-dragging': dragging }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <img
      v-if="src"
      ref="img"
      :src="src"
      :alt="alt"
      :style="imgStyle"
      draggable="false"
      loading="lazy"
      @load="measure"
    />
    <slot v-else />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

const props = withDefaults(
  defineProps<{
    src: string;
    alt?: string;
    x?: number;
    y?: number;
    zoom?: number;
    /** Allow dragging to move the focal point */
    adjustable?: boolean;
  }>(),
  { alt: '', x: 50, y: 50, zoom: 1, adjustable: false },
);
const emit = defineEmits<{ move: [x: number, y: number] }>();

const img = ref<HTMLImageElement | null>(null);
const natural = ref({ w: 0, h: 0 });
const dragging = ref(false);
let last = { x: 0, y: 0 };

const imgStyle = computed(() => ({
  objectPosition: `${props.x}% ${props.y}%`,
  transform: props.zoom !== 1 ? `scale(${props.zoom})` : undefined,
  transformOrigin: `${props.x}% ${props.y}%`,
}));

function measure() {
  const el = img.value;
  if (el) natural.value = { w: el.naturalWidth, h: el.naturalHeight };
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Pixels of drag needed to sweep the focal point across 0–100 % on one axis:
 * the overflow left by object-fit: cover (magnified by zoom) plus the extra
 * room created by zooming the box itself.
 */
function range(box: number, rendered: number) {
  return (rendered - box) * props.zoom + box * (props.zoom - 1);
}

function onDown(e: PointerEvent) {
  if (!props.adjustable || !props.src) return;
  dragging.value = true;
  last = { x: e.clientX, y: e.clientY };
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}

function onMove(e: PointerEvent) {
  if (!dragging.value) return;
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const { w, h } = natural.value;
  if (!w || !h) return;
  const s = Math.max(box.width / w, box.height / h);
  const rx = range(box.width, w * s);
  const ry = range(box.height, h * s);
  const dx = e.clientX - last.x;
  const dy = e.clientY - last.y;
  last = { x: e.clientX, y: e.clientY };
  // Dragging the picture right reveals more of its left side, so the focal point moves left
  const nx = rx > 0.5 ? clamp(props.x - (dx / rx) * 100) : props.x;
  const ny = ry > 0.5 ? clamp(props.y - (dy / ry) * 100) : props.y;
  if (nx !== props.x || ny !== props.y) emit('move', Math.round(nx * 10) / 10, Math.round(ny * 10) / 10);
}

function onUp() {
  dragging.value = false;
}
</script>
