<script setup lang="ts">
type NewsSummary = {
  id: number;
  title: string;
  tags: string[];
  summary: string;
  hasImage: boolean;
  by: { name: string; url: string; external: boolean } | null;
  createdAt: string;
  updatedAt: string;
};

const route = useRoute();
const canPost = await useCanModerate();

const currentPage = computed(() => Number(route.query.p || "1"));

const buildPageLink = (p: number) => ({
  path: route.path,
  query: { ...route.query, p: String(p) },
});

const selectedTags = computed(() =>
  ((route.query.tags as string) || "").split(",").filter(Boolean)
);

const { data } = await useAsyncData(
  "news",
  () =>
    toPage($fetch.raw<NewsSummary[]>("/api/news", {
      query: {
        p: currentPage.value,
        ps: 10,
        tags: route.query.tags,
      },
    })),
  { watch: [() => route.query.p, () => route.query.tags] },
);

const { data: allTags } = await useFetch<{ tag: string; count: number }[]>(
  "/api/news/tags",
);

const toggleTag = (tag: string) => {
  const tags = new Set(selectedTags.value);
  const existing = [...tags].find((t) => t.toLowerCase() === tag.toLowerCase());
  if (existing) tags.delete(existing);
  else tags.add(tag);
  navigateTo({
    path: route.path,
    query: { tags: [...tags].join(",") || undefined },
  });
};

const editorOpen = ref(false);

useHead({ title: "News - ScratchBox" });
</script>
<template>
  <div class="news-page">
    <div class="news-header">
      <h1>News</h1>
      <button v-if="canPost" @click="editorOpen = true">
        <Icon name="ri:add-line" /> Post News
      </button>
    </div>

    <NewsTags
      :tags="[
        ...new Set([...selectedTags, ...(allTags ?? []).map((t) => t.tag)]),
      ]"
      :selected="selectedTags"
      interactive
      @toggle="toggleTag"
    />

    <p v-if="!data?.items.length">Nothing here yet.</p>

    <article v-for="item in data?.items" :key="item.id" class="news-card">
      <NuxtLink v-if="item.hasImage" :to="`/news/${item.id}`">
        <img
          :src="`/api/news/${item.id}/image?v=${new Date(item.updatedAt).getTime()}`"
          alt=""
        />
      </NuxtLink>
      <h2>
        <NuxtLink :to="`/news/${item.id}`">{{ item.title }}</NuxtLink>
      </h2>
      <NewsByline :by="item.by" :createdAt="item.createdAt" />
      <NewsTags :tags="item.tags" :selected="selectedTags" />
      <p>{{ item.summary }}</p>
    </article>

    <div class="page-controls">
      <NuxtLink v-if="currentPage > 1" :to="buildPageLink(currentPage - 1)">
        Back
      </NuxtLink>
      <p>{{ currentPage }}</p>
      <NuxtLink v-if="data?.hasNext" :to="buildPageLink(currentPage + 1)">
        Next
      </NuxtLink>
    </div>

    <NewsEditor
      v-if="canPost"
      v-model:open="editorOpen"
      @saved="navigateTo(`/news/${$event}`)"
    />
  </div>
</template>
<style>
.news-page {
  max-width: 48rem;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1rem;

  & .news-header {
    display: flex;
    align-items: center;
    justify-content: space-between;

    & button {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      background: var(--color-primary);
      color: var(--color-primary-text);
      border: none;
      padding: 0.5rem 1rem;
      border-radius: 0.5rem;
      cursor: pointer;
      font-weight: bold;
      font-size: 0.875rem;

      & * {
        color: inherit;
      }
    }
  }

  & .page-controls {
    display: flex;
    gap: 1rem;
    align-items: center;
    justify-content: center;
    font-weight: bold;
    margin: 1rem 0;

    & a {
      background: var(--color-primary);
      border: none;
      color: var(--color-primary-text);
      padding: 0.5rem 1rem;
      border-radius: 0.5rem;
      cursor: pointer;
      font-weight: bold;
      text-decoration: none;
    }
  }
}

.news-card {
  background: var(--color-card-background);
  padding: 1rem;
  border-radius: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;

  & img {
    width: 100%;
    border-radius: 1rem;
  }

  & h2 a {
    color: var(--color-text);
    text-decoration: none;
  }
}
</style>
