<template>
  <q-page class="poy-page">
    <ArcBanner class="poy-hero" :class="{ 'poy-hero--photo': !!lead?.photo }">
      <div class="poy-hero__kicker">Person of the Year</div>
      <div v-if="featuredYear" class="poy-hero__year">{{ featuredYear }}</div>
      <h1 class="poy-hero__title">年度人物</h1>
      <template v-if="lead?.photo" #right>
        <EditorPhoto
          class="poy-hero__photo"
          :src="lead.photo"
          :alt="lead.name"
          :x="lead.photoX"
          :y="lead.photoY"
          :zoom="lead.photoZoom"
        />
      </template>
    </ArcBanner>

    <div class="ta-container poy">
      <div v-if="auth.isStaff" class="poy__tools">
        <q-btn flat no-caps dense icon="o_military_tech" label="管理年度人物" color="primary" :to="{ name: 'honorees' }" />
        <q-btn flat no-caps dense icon="o_how_to_vote" label="管理投票" color="primary" :to="{ name: 'polls' }" />
      </div>

      <router-link v-if="openPoll" class="poy-cta" :to="{ name: 'vote', query: { poll: openPoll.id } }">
        <span class="poy-cta__badge">投票中</span>
        <span class="poy-cta__title">{{ openPoll.title }}</span>
        <span v-if="openPoll.closesAt" class="poy-cta__meta">截止 {{ formatDateTime(openPoll.closesAt) }}</span>
        <span class="poy-cta__go">前往投票 <q-icon name="o_east" size="16px" /></span>
      </router-link>

      <div v-if="loading" class="poy-feature">
        <q-skeleton type="text" width="40%" height="48px" />
        <q-skeleton type="text" width="25%" />
        <q-skeleton type="text" :count="4" class="q-mt-lg" />
      </div>

      <EmptyState v-else-if="error" icon="o_cloud_off" label="無法載入">
        <q-btn outline color="primary" no-caps icon="o_refresh" label="重試" @click="load" />
      </EmptyState>

      <EmptyState v-else-if="year && !featured.length" icon="o_search_off" :label="`${year} 年度人物尚未公布`">
        <q-btn outline color="primary" no-caps label="最新年度人物" :to="{ name: 'person-of-the-year' }" />
      </EmptyState>

      <EmptyState v-else-if="!featured.length" icon="o_military_tech" label="尚未公布" />

      <section v-else class="poy-feature">
        <article v-for="h in featured" :key="h.id" class="poy-person">
          <EditorPhoto
            v-if="featured.length > 1"
            class="poy-person__photo"
            :src="h.photo"
            :alt="h.name"
            :x="h.photoX"
            :y="h.photoY"
            :zoom="h.photoZoom"
          >
            <span>{{ initial(h.name) }}</span>
          </EditorPhoto>
          <h2 class="poy-person__name">{{ h.name }}</h2>
          <div v-if="h.title" class="poy-person__title">{{ h.title }}</div>
          <div v-if="h.citation" class="article-body poy-person__citation" v-html="sanitize(h.citation)" />
          <div v-if="h.articleId || publicPollIds.has(h.pollId)" class="poy-person__links">
            <router-link v-if="h.articleId" :to="{ name: 'article', params: { id: h.articleId } }">
              閱讀專題報導 <q-icon name="o_east" size="16px" />
            </router-link>
            <router-link
              v-if="publicPollIds.has(h.pollId)"
              :to="{ name: 'vote', query: { poll: h.pollId } }"
            >
              票選結果 <q-icon name="o_east" size="16px" />
            </router-link>
          </div>
        </article>
      </section>

      <section v-if="archive.length" class="poy-archive">
        <h2 class="poy-archive__title">歷屆年度人物</h2>
        <div class="poy-archive__grid">
          <router-link
            v-for="h in archive"
            :key="h.id"
            class="poy-card"
            :to="{ name: 'person-of-the-year', params: { year: String(h.year) } }"
          >
            <EditorPhoto
              class="poy-card__photo"
              :src="h.photo"
              :alt="h.name"
              :x="h.photoX"
              :y="h.photoY"
              :zoom="h.photoZoom"
            >
              <span>{{ initial(h.name) }}</span>
            </EditorPhoto>
            <span class="poy-card__year">{{ h.year }}</span>
            <span class="poy-card__name">{{ h.name }}</span>
            <span v-if="h.title" class="poy-card__title">{{ h.title }}</span>
          </router-link>
        </div>
      </section>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useMeta } from 'quasar';
import ArcBanner from '@/components/ArcBanner.vue';
import EditorPhoto from '@/components/EditorPhoto.vue';
import EmptyState from '@/components/EmptyState.vue';
import { listPublishedHonorees } from '@/services/honorees';
import { listPublicPolls, pollPhase } from '@/services/polls';
import { useAuthStore } from '@/stores/auth';
import { formatDateTime, initial } from '@/utils/format';
import { sanitize } from '@/utils/html';
import type { Honoree, Poll } from '@/types/models';

const props = defineProps<{ year?: string }>();

const auth = useAuthStore();

const honorees = ref<Honoree[]>([]);
const polls = ref<Poll[]>([]);
const loading = ref(true);
const error = ref(false);

/** The year in the URL, or the latest published year */
const featuredYear = computed(() =>
  props.year ? Number(props.year) : (honorees.value[0]?.year ?? null),
);
const featured = computed(() => honorees.value.filter((h) => h.year === featuredYear.value));
const lead = computed(() => featured.value[0] ?? null);
const archive = computed(() => honorees.value.filter((h) => h.year !== featuredYear.value));

const openPoll = computed(() => polls.value.find((p) => pollPhase(p) === 'open') ?? null);
const publicPollIds = computed(() => new Set(polls.value.map((p) => p.id)));

useMeta(() => ({ title: featuredYear.value ? `${featuredYear.value} 年度人物` : '年度人物' }));

async function load() {
  loading.value = true;
  error.value = false;
  try {
    const [list, pollList] = await Promise.all([
      listPublishedHonorees(),
      listPublicPolls().catch(() => [] as Poll[]),
    ]);
    honorees.value = list;
    polls.value = pollList;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>
