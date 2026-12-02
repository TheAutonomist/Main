<template>
  <router-link class="lead" :to="{ name: 'article', params: { id: article.id } }">
    <!-- Covers are designed Instagram posts that already carry the headline, so the
         cover leads and the text beside it stays quiet -->
    <div class="lead__media">
      <img v-if="article.coverUrl" :src="article.coverUrl" alt="" />
      <div v-else class="lead__placeholder" aria-hidden="true" />
    </div>
    <div class="lead__body">
      <div class="ta-kicker">{{ CATEGORY_LABEL[article.category] }}</div>
      <h2 class="lead__title">{{ article.title }}</h2>
      <p v-if="article.subtitle || article.excerpt" class="lead__excerpt">
        {{ article.subtitle || article.excerpt }}
      </p>
      <div class="lead__meta">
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

defineProps<{ article: Article }>();
</script>
