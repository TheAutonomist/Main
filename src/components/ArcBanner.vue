<template>
  <section class="arc-banner" :class="`arc-banner--${size}`">
    <div class="arc-banner__shape" aria-hidden="true" />
    <div class="arc-banner__left">
      <slot />
    </div>
    <div class="arc-banner__right">
      <slot name="right">
        <span class="arc-banner__zh"><span class="on-green">自治</span><span class="on-white">學人</span></span>
      </slot>
    </div>
  </section>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: 'lg' | 'md' }>(), { size: 'lg' });
</script>
