<template>
  <span class="status-chip" :class="`status-chip--${status}`">{{ label }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  ARTICLE_STATUS_LABEL,
  CONTRIBUTION_STATUS_LABEL,
  POLL_STATUS_LABEL,
  ROLE_LABEL,
} from '@/constants';
import type { ArticleStatus, ContributionStatus, PollStatus, Role } from '@/types/models';

const props = defineProps<{ status: ArticleStatus | ContributionStatus | PollStatus | Role }>();

const label = computed(
  () =>
    (
      {
        ...POLL_STATUS_LABEL,
        ...ARTICLE_STATUS_LABEL,
        ...CONTRIBUTION_STATUS_LABEL,
        ...ROLE_LABEL,
      } as Record<string, string>
    )[props.status] ?? props.status,
);
</script>
