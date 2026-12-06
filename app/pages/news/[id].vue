<script setup lang="ts">
const id = useRoute().params.id as string;
const canEdit = await useCanModerate();

const { data: item, error, refresh } = await useFetch<{
  id: number;
  title: string;
  content: string;
  tags: string[];
  hasImage: boolean;
  by: { name: string; url: string; external: boolean } | null;
  githubUrl: string | null;
  createdAt: string;
  updatedAt: string;
}>(`/api/news/${id}`);

if (error.value) {
  throw createError(error.value);
}

useHead({ title: `${item.value?.title} - ScratchBox` });

const editorOpen = ref(false);

const deleteItem = async () => {
  if (!confirm("Delete this news post?")) return;
  try {
    await $fetch(`/api/news/${id}`, { method: "DELETE" });
    await navigateTo("/news");
  } catch (e) {
    alert(
      (e as { data?: { statusMessage?: string } })?.data?.statusMessage ??
        "Failed to delete",
    );
  }
};
</script>
<template>
  <div class="news-post" v-if="item">
    <NuxtLink to="/news">← News</NuxtLink>
    <h1>{{ item.title }}</h1>
    <NewsByline :by="item.by" :createdAt="item.createdAt" />
    <NewsTags :tags="item.tags" />
    <div class="news-actions" v-if="canEdit">
      <button @click="editorOpen = true">
        <Icon name="ri:edit-line" /> Edit
      </button>
      <button @click="deleteItem">
        <Icon name="ri:delete-bin-line" /> Delete
      </button>
    </div>
    <img
      v-if="item.hasImage"
      :src="`/api/news/${item.id}/image?v=${new Date(item.updatedAt).getTime()}`"
      alt=""
    />
    <MarkdownText :markdown="item.content" rich />
    <a
      v-if="item.githubUrl"
      :href="item.githubUrl"
      target="_blank"
      rel="noopener noreferrer"
    >View release on GitHub</a>

    <NewsEditor
      v-if="canEdit"
      v-model:open="editorOpen"
      :item="item"
      @saved="refresh()"
    />
  </div>
</template>
<style>
.news-post {
  max-width: 48rem;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;

  & img {
    width: 100%;
    border-radius: 1rem;
  }

  & .news-actions {
    display: flex;
    gap: 0.5rem;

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
}
</style>
