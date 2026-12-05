<script setup lang="ts">
const route = useRoute();
if (route.query.q === undefined || route.query.q === "") {
  throw createError({ statusCode: 400, statusMessage: "No query" });
}
const { data: boxResults, pending: boxesPending } = await useAsyncData(
  "search-box-results",
  async () => {
    if (route.query.type !== "boxes") return [];
    return await $fetch<
      { id: string; name: string; type: string; owner: string; projects: number }[]
    >("/api/box", {
      query: { q: route.query.q, p: route.query.p || "1", ps: 12 },
    });
  },
  {
    watch: [
      () => route.query.q,
      () => route.query.p,
      () => route.query.type,
    ],
  },
);

const { data: results, pending } = await useAsyncData(
  "search-results",
  () => {
    if (route.query.type === "boxes") return Promise.resolve([]);
    return $fetch<{ name: string; description: string; id: string }[]>(
      "/api/search",
      {
        query: {
          q: route.query.q,
          sort: route.query.sort,
          tags: route.query.tags,
          p: route.query.p || "1",
          ps: 12,
        },
      },
    );
  },
  {
    watch: [
      () => route.query.q,
      () => route.query.p,
      () => route.query.sort,
      () => route.query.tags,
      () => route.query.type,
    ],
  },
);

useHead({
  title: `Results for "${route.query.q}" - ScratchBox`,
  bodyAttrs: {
    class: "search-page",
  },
});
</script>
<template>
  <NuxtLayout
    name="projects"
    :projects="results"
    :boxes="boxResults"
    :pending="route.query.type === 'boxes' ? boxesPending : pending"
  >
    <h1>Results for "{{ route.query.q }}"</h1>
  </NuxtLayout>
</template>
