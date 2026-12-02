<template>
  <nav class="cat-line">
    <router-link
      v-for="c in CATEGORIES"
      :key="c.key"
      class="cat-line__item"
      :to="{ name: 'category', params: { category: c.key } }"
    >
      {{ c.label }}
    </router-link>
  </nav>
</template>

<script setup lang="ts">
import { CATEGORIES } from '@/constants';
</script>
