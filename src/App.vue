<template>
  <router-view />
</template>

<script setup lang="ts">
import { useMeta } from 'quasar';
import { SITE_NAME, SITE_NAME_EN } from '@/config/site';

useMeta({
  titleTemplate: (title) => (title ? `${title}｜${SITE_NAME}` : `${SITE_NAME} ${SITE_NAME_EN}`),
});
</script>
