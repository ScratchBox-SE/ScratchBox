<script setup lang="ts">
const props = defineProps<{
  by: { name: string; url: string; external: boolean } | null;
  createdAt: string;
}>();
</script>
<template>
  <p class="news-byline">
    <template v-if="props.by">
      By
      <a
        v-if="props.by.external"
        :href="props.by.url"
        target="_blank"
        rel="noopener noreferrer"
      >{{ props.by.name }}</a>
      <NuxtLink v-else :to="props.by.url">{{ props.by.name }}</NuxtLink>
      ·
    </template>
    {{ useFormatedTime(new Date(props.createdAt)) }} ago
  </p>
</template>
