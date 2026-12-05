<script setup lang="ts">
const route = useRoute();

const user = await useCurrentUser();

type BoxSummary = {
  id: string;
  name: string;
  type: string;
  owner: string;
  projects?: number;
  role?: string;
};

const page = () => Number(route.query.p || "1");
const isBoxes = () => route.query.type === "boxes";
const showMine = () => route.query.mine === "1" && user.loggedIn;

const fetchBoxes = async (): Promise<Page<BoxSummary>> => {
  if (showMine()) {
    const items = await $fetch<BoxSummary[]>("/api/box/mine", {
      headers: useRequestHeaders(["cookie"]),
    });
    return { items, hasNext: false };
  }
  return await toPage($fetch.raw<BoxSummary[]>("/api/box", {
    query: { p: page(), ps: 12 },
  }));
};

const fetchProjects = () =>
  toPage($fetch.raw<{ name: string; description: string; id: string }[]>(
    "/api/projects",
    {
      query: {
        sort: route.query.sort || "trending",
        tags: route.query.tags,
        p: page(),
        ps: 12,
      },
    },
  ));

const { data: boxPage, pending: boxesPending } = await useAsyncData(
  "explore-boxes",
  async () => isBoxes() ? await fetchBoxes() : { items: [], hasNext: false },
  {
    watch: [
      () => route.query.type,
      () => route.query.mine,
      () => route.query.p,
    ],
  },
);

const { data: projectPage, pending } = await useAsyncData(
  "explore-results",
  async () => isBoxes() ? { items: [], hasNext: false } : await fetchProjects(),
  {
    watch: [
      () => route.query.p,
      () => route.query.sort,
      () => route.query.tags,
      () => route.query.type,
    ],
  },
);

const boxes = computed(() => boxPage.value?.items);
const projects = computed(() => projectPage.value?.items);
const hasNext = computed(() =>
  (isBoxes() ? boxPage.value : projectPage.value)?.hasNext ?? false
);

useHead({
  title: "Explore - ScratchBox",
  bodyAttrs: {
    class: "explore-page",
  },
});
</script>
<template>
  <NuxtLayout
    name="projects"
    :projects="projects"
    :boxes="boxes"
    :pending="route.query.type === 'boxes' ? boxesPending : pending"
    :hasNext="hasNext"
  />
</template>
