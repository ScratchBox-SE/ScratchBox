<script setup lang="ts">
useHead({ title: "Settings - ScratchBox" });

const route = useRoute();

const user = await useCurrentUser();
if (!user.loggedIn) {
  await navigateTo(`/login?redirect=${encodeURIComponent(route.fullPath)}`);
}

const { data: methods, refresh } = await useFetch("/api/auth/methods", {
  headers: useRequestHeaders(["cookie"]),
});

const labels: Record<string, string> = {
  scratch: "Scratch",
  github: "GitHub",
  rotur: "Rotur",
};

const message = ref(
  route.query.linked
    ? `${labels[route.query.linked as string]} linked.`
    : route.query.renamed
    ? "Username changed."
    : "",
);
const error = ref((route.query.error as string) || "");

const errorMessage = (e: unknown, fallback: string) =>
  (e as { data?: { statusMessage?: string } })?.data?.statusMessage ??
    fallback;

const isLinked = (provider: string) =>
  !!methods.value?.identities.some((i) => i.provider === provider);

const unlink = async (provider: string) => {
  error.value = message.value = "";
  try {
    await $fetch("/api/auth/identity", {
      method: "DELETE",
      body: { provider },
    });
    message.value = `${labels[provider]} unlinked.`;
    await refresh();
  } catch (e) {
    error.value = errorMessage(e, "Failed to unlink");
  }
};

const linkingScratch = ref(false);
const onScratchDone = async () => {
  linkingScratch.value = false;
  message.value = "Scratch linked.";
  await refresh();
};

const newUsername = ref("");
const renameUsername = async () => {
  error.value = message.value = "";
  try {
    await $fetch("/api/auth/username", {
      method: "POST",
      body: { username: newUsername.value },
    });
    window.location.href = "/settings?renamed=1";
  } catch (e) {
    error.value = errorMessage(e, "Failed to change username");
  }
};
const canRename = computed(() =>
  !methods.value?.nextRenameAt ||
  new Date(methods.value.nextRenameAt) <= new Date()
);

const currentPassword = ref("");
const newPassword = ref("");
const savePassword = async () => {
  error.value = message.value = "";
  try {
    await $fetch("/api/auth/password/set", {
      method: "POST",
      body: { current: currentPassword.value, password: newPassword.value },
    });
    currentPassword.value = newPassword.value = "";
    message.value = "Password saved.";
    await refresh();
  } catch (e) {
    error.value = errorMessage(e, "Failed to save password");
  }
};
</script>
<template>
  <div class="settings" v-if="methods">
    <h1>Settings</h1>
    <p v-if="message" class="message">{{ message }}</p>
    <p v-if="error" class="error">{{ error }}</p>

    <section>
      <h2>Username</h2>
      <p>
        You're <strong>{{ methods.username }}</strong>. Your old name is held
        for 30 days after a change, and you can change it once every 30
        days. Changing only the capitalisation is always allowed.
      </p>
      <p v-if="!canRename">
        You can pick a new name on
        {{ new Date(methods.nextRenameAt!).toLocaleDateString() }}.
      </p>
      <form @submit.prevent="renameUsername">
        <input
          v-model="newUsername"
          type="text"
          placeholder="New username"
          maxlength="20"
          required
        />
        <button type="submit">Change username</button>
      </form>
    </section>

    <section>
      <h2>Login methods</h2>
      <p>
        You can log in as <strong>{{ methods.username }}</strong> with any of
        these.
      </p>
      <ul>
        <li v-for="provider in ['scratch', ...methods.available]"
          :key="provider">
          <span>
            {{ labels[provider] }}
            <small v-if="provider === 'scratch' && isLinked('scratch')">
              ({{ methods.identities.find((i) => i.provider === "scratch")?.label }})
            </small>
          </span>
          <button v-if="isLinked(provider)" type="button"
            @click="unlink(provider)">
            Unlink
          </button>
          <button
            v-else-if="provider === 'scratch'"
            type="button"
            @click="linkingScratch = !linkingScratch"
          >
            {{ linkingScratch ? "Cancel" : "Link" }}
          </button>
          <a v-else
            :href="`/api/auth/oauth/${provider}/start?link=1&redirect=/settings`">
            Link
          </a>
        </li>
      </ul>
      <ScratchAuth v-if="linkingScratch" link @done="onScratchDone" />
    </section>

    <section>
      <h2>Password</h2>
      <p v-if="!methods.hasPassword">
        You don't have a password yet. Add one to log in with your username.
      </p>
      <form @submit.prevent="savePassword">
        <input
          v-if="methods.hasPassword"
          v-model="currentPassword"
          type="password"
          placeholder="Current password"
          autocomplete="current-password"
          required
        />
        <input
          v-model="newPassword"
          type="password"
          placeholder="New password"
          autocomplete="new-password"
          minlength="8"
          maxlength="128"
          required
        />
        <button type="submit">
          {{ methods.hasPassword ? "Change password" : "Set password" }}
        </button>
      </form>
    </section>
  </div>
</template>
<style>
.settings {
  max-width: 640px;
  margin: 0 auto;
  display: grid;
  gap: 1.5rem;

  & section {
    background: var(--color-secondary-background);
    padding: 1.5rem;
    border-radius: 1.5rem;
    display: grid;
    gap: 0.75rem;
  }

  & ul {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }

  & li {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  & form {
    display: grid;
    gap: 0.5rem;
    max-width: 320px;

    & input {
      background-color: var(--color-background);
      border: none;
      outline: none;
      padding: 0.5rem;
      border-radius: 0.5rem;

      &:focus {
        outline: 2px solid var(--color-primary);
      }
    }
  }

  & button,
  & li > a {
    width: max-content;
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
    font-size: 0.875rem;
    text-decoration: none;

    & * {
      color: inherit;
    }
  }

  & .error {
    color: var(--color-error, #e5484d);
  }
}
</style>
