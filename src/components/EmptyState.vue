<template>
  <div class="empty-state">
    <q-icon :name="icon" size="40px" />
    <div class="empty-state__label">{{ label }}</div>
    <slot />
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ label: string; icon?: string }>(), { icon: 'o_inbox' });
</script>
