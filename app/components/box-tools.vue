<script setup lang="ts">
const user = await useCurrentUser();
const { findBlockedWordError } = useBlockedWordCheck();

const errorMessage = (e: unknown, fallback: string) =>
  (e as { data?: { statusMessage?: string } })?.data?.statusMessage ??
    fallback;

const { data: invites, refresh: refreshInvites } = await useAsyncData(
  "my-box-invites",
  () =>
    user.loggedIn
      ? $fetch<
        { id: string; name: string; owner: string; invitedBy: string }[]
      >(
        "/api/box/invites",
        { headers: useRequestHeaders(["cookie"]) },
      )
      : Promise.resolve([]),
);

const respondToInvite = async (id: string, accept: boolean) => {
  try {
    await $fetch(`/api/box/${id}/${accept ? "join" : "invite"}`, {
      method: accept ? "POST" : "DELETE",
    });
    if (accept) return await navigateTo(`/box/${id}`);
    await refreshInvites();
  } catch (e) {
    alert(errorMessage(e, "Failed to respond to invitation"));
  }
};

const createDialogOpen = ref(false);
const createName = ref("");
const createDescription = ref("");
const createType = ref<"public" | "private">("public");
const createError = ref("");

const createBox = async () => {
  createError.value = "";

  const blockedWordError = await findBlockedWordError({
    "Box name": createName.value,
    "Description": createDescription.value,
  });
  if (blockedWordError) {
    createError.value = blockedWordError;
    return;
  }

  try {
    await navigateTo(
      `/box/${await $fetch("/api/box", {
        method: "POST",
        body: {
          name: createName.value,
          description: createDescription.value,
          type: createType.value,
        },
      })}`,
    );
  } catch (e) {
    createError.value = errorMessage(e, "Failed to create box");
  }
};
</script>
<template>
  <div class="box-tools" v-if="user.loggedIn">
    <button @click="createDialogOpen = true">
      <Icon name="ri:add-line" /> New Box
    </button>
    <div v-for="invite in invites" :key="invite.id" class="invite">
      <span>
        <b>{{ invite.invitedBy }}</b> invited you to
        <NuxtLink :to="`/box/${invite.id}`">{{ invite.name }}</NuxtLink>
      </span>
      <div>
        <button @click="respondToInvite(invite.id, true)">Join</button>
        <button @click="respondToInvite(invite.id, false)">Decline</button>
      </div>
    </div>
    <Dialog title="New Box" v-model:open="createDialogOpen">
      <input
        type="text"
        placeholder="Box Name..."
        v-model="createName"
        maxlength="64"
        @input="createError = ''"
      />
      <textarea
        placeholder="Description (markdown supported)..."
        v-model="createDescription"
        rows="4"
        @input="createError = ''"
      />
      <select v-model="createType">
        <option value="public">Public - listed on Explore and Search</option>
        <option
          value="private">Private - unlisted, anyone with the link can view</option>
      </select>
      <p class="create-error" v-if="createError">{{ createError }}</p>
      <button @click="createBox">Create</button>
    </Dialog>
  </div>
</template>
<style>
.box-tools {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: 1rem;

  & > button,
  & .invite button {
    & * {
      color: inherit;
    }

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
  }

  & .invite {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    background: var(--color-secondary-background);
    padding: 0.75rem 1rem;
    border-radius: 1rem;

    & > div {
      display: flex;
      gap: 0.5rem;
    }
  }
}
</style>
