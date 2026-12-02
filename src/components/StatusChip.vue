<template>
  <span class="status-chip" :class="`status-chip--${status}`">{{ label }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ARTICLE_STATUS_LABEL, CONTRIBUTION_STATUS_LABEL, ROLE_LABEL } from '@/constants';
import type { ArticleStatus, ContributionStatus, Role } from '@/types/models';

const props = defineProps<{ status: ArticleStatus | ContributionStatus | Role }>();

const label = computed(
  () =>
    ({ ...ARTICLE_STATUS_LABEL, ...CONTRIBUTION_STATUS_LABEL, ...ROLE_LABEL })[props.status] ??
    props.status,
);
</script>
