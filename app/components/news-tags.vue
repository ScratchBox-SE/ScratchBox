<script setup lang="ts">
const props = defineProps<{
  tags: string[];
  selected?: string[];
  interactive?: boolean;
}>();
const emit = defineEmits<{ toggle: [tag: string] }>();

const isSelected = (tag: string) =>
  props.selected?.some((s) => s.toLowerCase() === tag.toLowerCase()) ?? false;
</script>
<template>
  <div class="news-tags" v-if="props.tags.length">
    <TagPill
      v-for="tag in props.tags"
      :key="tag"
      :label="tag"
      :selected="isSelected(tag)"
      :interactive="props.interactive"
      @toggle="emit('toggle', tag)"
    />
  </div>
</template>
<style>
.news-tags {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
</style>
