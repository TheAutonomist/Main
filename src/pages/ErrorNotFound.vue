<template>
  <q-page class="nf">
    <ArcBanner size="md">
      <div class="nf__code">404</div>
      <q-btn
        outline
        no-caps
        color="white"
        icon="o_west"
        label="回首頁"
        class="nf__btn"
        :to="{ name: 'home' }"
      />
    </ArcBanner>
  </q-page>
</template>

<script setup lang="ts">
import { useMeta } from 'quasar';
import ArcBanner from '@/components/ArcBanner.vue';

useMeta({ title: '404' });
</script>
