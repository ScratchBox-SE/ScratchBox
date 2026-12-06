<script setup lang="ts">
const route = useRoute();
if (route.query.q === undefined || route.query.q === "") {
  throw createError({ statusCode: 400, statusMessage: "No query" });
}
const page = () => Number(route.query.p || "1");
const isBoxes = () => route.query.type === "boxes";

const fetchBoxes = () =>
  toPage($fetch.raw<
    {
      id: string;
      name: string;
      type: string;
      owner: string;
      projects: number;
    }[]
  >("/api/box", { query: { q: route.query.q, p: page(), ps: 12 } }));

const fetchProjects = () =>
  toPage($fetch.raw<{ name: string; description: string; id: string }[]>(
    "/api/search",
    {
      query: {
        q: route.query.q,
        sort: route.query.sort,
        tags: route.query.tags,
        p: page(),
        ps: 12,
      },
    },
  ));

const { data: boxPage, pending: boxesPending } = await useAsyncData(
  "search-box-results",
  async () => isBoxes() ? await fetchBoxes() : { items: [], hasNext: false },
  {
    watch: [
      () => route.query.q,
      () => route.query.p,
      () => route.query.type,
    ],
  },
);

const { data: projectPage, pending } = await useAsyncData(
  "search-results",
  async () => isBoxes() ? { items: [], hasNext: false } : await fetchProjects(),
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

const boxResults = computed(() => boxPage.value?.items);
const results = computed(() => projectPage.value?.items);
const hasNext = computed(() =>
  (isBoxes() ? boxPage.value : projectPage.value)?.hasNext ?? false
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
    :hasNext="hasNext"
  >
    <h1>Results for "{{ route.query.q }}"</h1>
  </NuxtLayout>
</template>
