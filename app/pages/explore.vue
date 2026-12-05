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

const { data: boxes, pending: boxesPending } = await useAsyncData(
  "explore-boxes",
  async () => {
    if (route.query.type !== "boxes") return [];
    if (route.query.mine === "1" && user.loggedIn) {
      return await $fetch<BoxSummary[]>("/api/box/mine", {
        headers: useRequestHeaders(["cookie"]),
      });
    }
    return await $fetch<BoxSummary[]>("/api/box", {
      query: { p: route.query.p || "1", ps: 12 },
    });
  },
  {
    watch: [
      () => route.query.type,
      () => route.query.mine,
      () => route.query.p,
    ],
  },
);

const { data: projects, pending } = await useAsyncData(
  "explore-results",
  () => {
    if (route.query.type === "boxes") return Promise.resolve([]);
    return $fetch<{ name: string; description: string; id: string }[]>(
      "/api/projects",
      {
        query: {
          sort: route.query.sort || "trending",
          tags: route.query.tags,
          p: route.query.p || "1",
          ps: 12,
        },
      },
    );
  },
  {
    watch: [
      () => route.query.p,
      () => route.query.sort,
      () => route.query.tags,
      () => route.query.type,
    ],
  },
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
  />
</template>
