<script setup lang="ts">
const props = defineProps<{
  id: string;
  name: string;
  type: string;
  owner?: string;
  projects?: number;
  role?: string | null;
}>();
</script>
<template>
  <NuxtLink :to="`/box/${props.id}`" class="box-card">
    <object :data="`/api/box/${props.id}/thumbnail`" type="image/png">
      <nuxt-img src="/default-thumbnail.png" />
    </object>
    <h2>{{ props.name }}</h2>
    <div class="meta">
      <span class="badge">
        <Icon
          :name="props.type === 'private' ? 'ri:lock-line' : 'ri:global-line'"
        />
        {{ props.type === "private" ? "Private" : "Public" }}
      </span>
      <span v-if="props.role" class="badge">{{ props.role }}</span>
    </div>
    <p v-if="props.owner">By {{ props.owner }}</p>
    <p v-if="props.projects !== undefined">
      {{ props.projects }} project{{ props.projects === 1 ? "" : "s" }}
    </p>
  </NuxtLink>
</template>
<style>
.box-card {
  background: var(--color-secondary-background);
  color: var(--color-text);
  font-weight: unset;
  text-decoration: none;
  padding: 1rem;
  border-radius: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  transition: 50ms background ease-in-out;

  &:hover {
    background: color-mix(
      in srgb,
      rgba(0, 0, 0, 0.125),
      var(--color-secondary-background)
    );
  }

  & object,
  & img {
    width: 100%;
    border-radius: 1rem;
  }

  & h2,
  & p {
    margin: 0;
    overflow-wrap: anywhere;
  }

  & p {
    font-size: 0.875rem;
    opacity: 0.75;
  }

  & .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  & .badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--color-background);
    padding: 0.125rem 0.625rem;
    border-radius: 2rem;
    font-size: 0.8rem;
    font-weight: bold;
    text-transform: capitalize;
  }
}
</style>
