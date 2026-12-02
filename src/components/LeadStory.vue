<template>
  <article class="lead">
    <router-link class="lead__media" :to="to" tabindex="-1" aria-hidden="true">
      <img v-if="article.coverUrl" :src="article.coverUrl" alt="" />
      <span v-else class="lead__fallback">{{ CATEGORY_LABEL[article.category] }}</span>
    </router-link>
    <div class="lead__arc" aria-hidden="true" />
    <router-link class="lead__body" :to="to">
      <div class="lead__kicker">{{ CATEGORY_LABEL[article.category] }}</div>
      <h2 class="lead__title">{{ article.title }}</h2>
      <p v-if="article.subtitle || article.excerpt" class="lead__excerpt">
        {{ article.subtitle || article.excerpt }}
      </p>
      <div class="lead__meta">
        <span v-if="article.authorName">{{ article.authorName }}</span>
        <span>{{ formatDate(article.publishedAt) }}</span>
      </div>
    </router-link>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CATEGORY_LABEL } from '@/constants';
import { formatDate } from '@/utils/format';
import type { Article } from '@/types/models';

const props = defineProps<{ article: Article }>();
const to = computed(() => ({ name: 'article', params: { id: props.article.id } }));
</script>
