<template>
  <router-link
    class="a-card"
    :class="`a-card--${variant}`"
    :to="{ name: 'article', params: { id: article.id } }"
  >
    <div v-if="variant !== 'text'" class="a-card__media">
      <img v-if="article.coverUrl" :src="article.coverUrl" :alt="article.title" loading="lazy" />
      <div v-else class="a-card__placeholder" aria-hidden="true" />
    </div>
    <div class="a-card__body">
      <div class="ta-kicker">{{ CATEGORY_LABEL[article.category] }}</div>
      <h3 class="a-card__title">{{ article.title || '（未命名）' }}</h3>
      <p v-if="variant !== 'text' && article.excerpt" class="a-card__excerpt">
        {{ article.excerpt }}
      </p>
      <div class="a-card__meta">
        <span v-if="article.authorName">{{ article.authorName }}</span>
        <span>{{ formatDate(article.publishedAt) }}</span>
      </div>
    </div>
  </router-link>
</template>

<script setup lang="ts">
import { CATEGORY_LABEL } from '@/constants';
import { formatDate } from '@/utils/format';
import type { Article } from '@/types/models';

withDefaults(defineProps<{ article: Article; variant?: 'card' | 'row' | 'text' }>(), {
  variant: 'card',
});
</script>
