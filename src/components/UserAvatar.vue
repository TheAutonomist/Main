<template>
  <span class="ta-avatar" :class="{ 'ta-avatar--lg': size === 'lg', 'ta-avatar--dark': dark }">
    <!-- Google profile photos can 403 when a Referer header is sent -->
    <img
      v-if="src && !failed"
      :src="src"
      alt=""
      referrerpolicy="no-referrer"
      draggable="false"
      @error="failed = true"
    />
    <template v-else>{{ initial(name) }}</template>
  </span>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { initial } from '@/utils/format';

const props = withDefaults(
  defineProps<{
    name: string | null | undefined;
    src?: string | null;
    size?: 'md' | 'lg';
    dark?: boolean;
  }>(),
  { src: '', size: 'md', dark: false },
);

/** Falls back to the initial when the photo can't load */
const failed = ref(false);
watch(
  () => props.src,
  () => (failed.value = false),
);
</script>
