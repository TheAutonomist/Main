<template>
  <span class="brand" :class="`brand--${variant}`">
    <span v-if="variant !== 'zh'" class="brand__en">The Autonomist</span>
    <span v-if="variant === 'inline'" class="brand__rule" aria-hidden="true" />
    <span v-if="variant !== 'en'" class="brand__zh">自治學人</span>
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'inline' | 'stacked' | 'en' | 'zh' }>(), {
  variant: 'inline',
});
</script>
