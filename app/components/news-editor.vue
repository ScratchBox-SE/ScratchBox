<script setup lang="ts">
const props = defineProps<{
  open: boolean;
  item?: {
    id: number;
    title: string;
    content: string;
    tags: string[];
    hasImage: boolean;
  };
}>();
const emit = defineEmits<{
  "update:open": [open: boolean];
  saved: [id: number];
}>();

const title = ref("");
const content = ref("");
const tags = ref("");
const removeImage = ref(false);
const error = ref("");
const busy = ref(false);
const imageInput = useTemplateRef("imageInput") as Ref<HTMLInputElement>;

watch(() => props.open, (open) => {
  if (!open) return;
  title.value = props.item?.title ?? "";
  content.value = props.item?.content ?? "";
  tags.value = props.item?.tags.join(", ") ?? "";
  removeImage.value = false;
  error.value = "";
});

const errorMessage = (e: unknown, fallback: string) =>
  (e as { data?: { statusMessage?: string } })?.data?.statusMessage ??
    fallback;

const save = async () => {
  error.value = "";
  busy.value = true;
  try {
    const body = {
      title: title.value,
      content: content.value,
      tags: tags.value.split(",").map((t) => t.trim()).filter(Boolean),
    };
    let id = props.item?.id;
    if (id) {
      await $fetch(`/api/news/${id}`, { method: "PATCH", body });
    } else {
      id = (await $fetch<{ id: number }>("/api/news", {
        method: "POST",
        body,
      })).id;
    }

    const file = imageInput.value?.files?.[0];
    if (file) {
      const form = new FormData();
      form.append("file", file, file.name);
      await $fetch(`/api/news/${id}/image`, { method: "POST", body: form });
    } else if (removeImage.value) {
      await $fetch(`/api/news/${id}/image`, { method: "DELETE" });
    }

    emit("update:open", false);
    emit("saved", id);
  } catch (e) {
    error.value = errorMessage(e, "Failed to save");
  } finally {
    busy.value = false;
  }
};
</script>
<template>
  <Dialog
    :title="props.item ? 'Edit News' : 'Post News'"
    :open="props.open"
    @update:open="emit('update:open', $event)"
  >
    <input type="text" placeholder="Title..." maxlength="120" v-model="title" />
    <textarea
      rows="10"
      placeholder="Write in Markdown..."
      maxlength="20000"
      v-model="content"
    ></textarea>
    <input
      type="text"
      placeholder="Tags, separated by commas (optional)..."
      v-model="tags"
    />
    <label>
      Image (optional)
      <input type="file" accept="image/*" ref="imageInput" />
    </label>
    <label v-if="props.item?.hasImage">
      <input type="checkbox" v-model="removeImage" /> Remove current image
    </label>
    <p class="create-error" v-if="error">{{ error }}</p>
    <button :disabled="busy" @click="save">
      {{ props.item ? "Save" : "Post" }}
    </button>
  </Dialog>
</template>
