<script setup lang="ts">
useHead({
  title: "Choose a Username - ScratchBox",
  bodyAttrs: { class: "login-page" },
});

const route = useRoute();
const redirect = (route.query.redirect as string) || "/";

const providerNames: Record<string, string> = {
  scratch: "Scratch",
  github: "GitHub",
  rotur: "Rotur",
};

const pending = await $fetch("/api/auth/signup", {
  headers: useRequestHeaders(["cookie"]),
}).catch(() => null);

if (!pending) {
  await navigateTo(`/login?redirect=${encodeURIComponent(redirect)}`);
}

const username = ref(pending?.suggested ?? "");
const error = ref("");
const busy = ref(false);

const submit = async () => {
  error.value = "";
  busy.value = true;
  try {
    await $fetch("/api/auth/signup", {
      method: "POST",
      body: { username: username.value },
    });
    window.location.href = redirect;
  } catch (e) {
    error.value = (e as { data?: { statusMessage?: string } })?.data
      ?.statusMessage ?? "Something went wrong. Please try again.";
  } finally {
    busy.value = false;
  }
};
</script>
<template>
  <div class="login" v-if="pending">
    <h1>Choose a Username</h1>
    <p>
      You're signed in with {{ providerNames[pending.provider] }}. Pick the
      username you'll use on ScratchBox - it doesn't have to match your
      {{ providerNames[pending.provider] }} username.
    </p>

    <p v-if="error" class="error">{{ error }}</p>

    <form class="password-form" @submit.prevent="submit">
      <input
        v-model="username"
        type="text"
        placeholder="Username"
        autocomplete="username"
        maxlength="20"
        required
      />
      <button type="submit" :disabled="busy">Continue</button>
    </form>
    <p class="hint">
      3-20 characters: letters, numbers, _ and -. You can change it later
      in Settings.
    </p>

    <p class="terms-notice">
      By continuing, you agree to ScratchBox's
      <NuxtLink to="/terms">Terms of Service</NuxtLink>
      and <NuxtLink to="/rules">Rules</NuxtLink>.
    </p>
  </div>
</template>
<style src="~/assets/css/login.css"></style>
