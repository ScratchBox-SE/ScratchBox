<script setup lang="ts">
const props = withDefaults(
  defineProps<{ title?: string; close?: boolean; open?: boolean }>(),
  {
    close: true,
    open: false,
  },
);

const dialogRef = useTemplateRef("dialogRef");

const emit = defineEmits(["update:open"]);

watch(
  () => props.open,
  (open) => {
    if (open) {
      dialogRef.value?.showModal();
    } else {
      dialogRef.value?.close();
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (props.open) {
    dialogRef.value?.showModal();
  }
});

const handleClick = (e: MouseEvent) => {
  if (e.target === dialogRef.value) {
    emit("update:open", false);
  }
};
</script>
<template>
  <dialog
    ref="dialogRef"
    @cancel.prevent='emit("update:open", false)'
    @click="handleClick"
  >
    <header>
      <h3 v-if="props.title">{{ props.title }}</h3>
      <Icon name="ri:close-circle-fill" @click='emit("update:open", false)' />
    </header>
    <div class="content">
      <slot />
    </div>
    <div class="dialog-actions" v-if="$slots.actions">
      <slot name="actions" />
    </div>
  </dialog>
</template>
<style>
dialog {
  background: var(--color-secondary-background);
  border: none;
  position: fixed;
  left: 50vw;
  top: 50vh;
  translate: -50% -50%;
  box-shadow: rgba(0, 0, 0, 0.125) 0 0 0.25rem 0.25rem;
  border-radius: 1rem;
  min-width: 20rem;
  padding: 1rem 1.125rem;

  & * {
    color: var(--color-text);
  }

  & > header {
    display: flex;
    position: relative;
    margin-bottom: 0.75rem;
    align-items: center;

    & > span {
      position: absolute;
      right: 0;
      cursor: pointer;
    }
  }

  &::backdrop {
    background-color: rgba(0, 0, 0, 0.5);
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    font-weight: unset;

    & input,
    & select,
    & textarea {
      background-color: var(--color-background);
      border: none;
      outline: none;
      padding: 0.5rem;
      border-radius: 0.5rem;

      &:focus {
        outline: 2px solid var(--color-primary);
      }
    }

    & textarea {
      resize: vertical;
      font-family: inherit;
    }

    & .pick-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0.75rem;
      width: min(34rem, 80vw);
      max-height: 60vh;
      overflow-y: auto;
    }

    & .pick-card {
      background: var(--color-background);
      border-radius: 1rem;
      padding: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;

      & object,
      & img {
        width: 100%;
        border-radius: 0.75rem;
      }

      & .name {
        display: flex;
        align-items: center;
        gap: 0.25rem;
        font-weight: bold;
        overflow-wrap: anywhere;
      }

      & button {
        align-self: stretch;
        margin-top: auto;
      }
    }

    & button {
      align-self: flex-end;
    }
  }

  & .dialog-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;

    & > .start {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-right: auto;
    }
  }

  & .content button,
  & .dialog-actions button {
    background-color: var(--color-primary);
    padding: 0.5rem;
    color: var(--color-primary-text) !important;
    border: none;
    border-radius: 0.5rem;
    cursor: pointer;
    font-size: 0.875rem;

    & * {
      color: inherit !important;
    }
  }
}
</style>
