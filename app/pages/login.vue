<script setup lang="ts">
useHead({
  title: "Log In - ScratchBox",
  bodyAttrs: {
    class: "login-page",
  },
});

const route = useRoute();
const redirect = (route.query.redirect as string) || "/";

const { data: providers } = await useFetch("/api/auth/providers");

const mode = ref<"login" | "register">("login");
const method = ref<"choose" | "scratch" | "banned">("choose");
const username = ref("");
const password = ref("");
const busy = ref(false);
const error = ref((route.query.error as string) || "");

const banReason = ref<string | null>(null);
const banExpiresAt = ref<string | null>(null);

const errorMessage = (e: unknown, fallback: string) =>
  (e as { data?: { statusMessage?: string } })?.data?.statusMessage ??
    fallback;

const goToSite = () => {
  window.location.href = redirect;
};

const goToSignup = () => {
  window.location.href = `/signup?redirect=${encodeURIComponent(redirect)}`;
};

const submitPassword = async () => {
  error.value = "";
  busy.value = true;
  try {
    const data = await $fetch<{
      banned?: boolean;
      banReason?: string | null;
      banExpiresAt?: string | null;
    }>(
      `/api/auth/password/${mode.value === "login" ? "login" : "register"}`,
      {
        method: "POST",
        body: { username: username.value, password: password.value },
      },
    );
    if (data.banned) {
      method.value = "banned";
      banReason.value = data.banReason ?? null;
      banExpiresAt.value = data.banExpiresAt ?? null;
    } else {
      goToSite();
    }
  } catch (e) {
    error.value = errorMessage(e, "Something went wrong. Please try again.");
  } finally {
    busy.value = false;
  }
};

const onScratchDone = (result: {
  needsSignup?: boolean;
  banned?: boolean;
  banReason?: string | null;
  banExpiresAt?: string | null;
}) => {
  if (result.needsSignup) return goToSignup();
  if (result.banned) {
    method.value = "banned";
    banReason.value = result.banReason ?? null;
    banExpiresAt.value = result.banExpiresAt ?? null;
    return;
  }
  goToSite();
};

const oauthLabels: Record<string, string> = {
  github: "GitHub",
  rotur: "Rotur",
};
const oauthIcons: Record<string, string> = {
  github: "simple-icons:github",
  rotur: "ri:planet-line",
};
</script>
<template>
  <div class="login">
    <h1>{{ mode === "login" ? "Log In" : "Create Account" }}</h1>

    <p v-if="error" class="error">{{ error }}</p>

    <template v-if="method === 'choose'">
      <form class="password-form" @submit.prevent="submitPassword">
        <input
          v-model="username"
          type="text"
          placeholder="Username"
          autocomplete="username"
          maxlength="20"
          required
        />
        <input
          v-model="password"
          type="password"
          placeholder="Password"
          :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
          maxlength="128"
          required
        />
        <button type="submit" :disabled="busy">
          {{ mode === "login" ? "Log In" : "Create Account" }}
        </button>
      </form>

      <p class="hint" v-if="mode === 'register'">
        Passwords can't be reset - there's no email on file. Consider also
        linking another login method from Settings afterwards.
      </p>

      <p class="switch">
        <template v-if="mode === 'login'">
          New here?
          <a href="#" @click.prevent="mode = 'register'; error = ''">Create an account</a>
        </template>
        <template v-else>
          Already have an account?
          <a href="#" @click.prevent="mode = 'login'; error = ''">Log in</a>
        </template>
      </p>

      <div class="divider"><span>or continue with</span></div>

      <div class="providers">
        <a
          v-for="provider in providers?.oauth ?? []"
          :key="provider"
          class="provider"
          :href="`/api/auth/oauth/${provider}/start?redirect=${
            encodeURIComponent(redirect)
          }`"
        >
          <Icon :name="oauthIcons[provider] ?? 'ri:login-box-line'" />
          {{ oauthLabels[provider] ?? provider }}
        </a>
        <button class="provider" type="button" @click="method = 'scratch'">
          <Icon name="simple-icons:scratch" /> Scratch
        </button>
      </div>
    </template>

    <template v-else-if="method === 'scratch'">
      <ScratchAuth @done="onScratchDone" />
      <button class="secondary" type="button" @click="method = 'choose'">
        Back
      </button>
    </template>

    <template v-else-if="method === 'banned'">
      <p>
        This account has been banned{{ banExpiresAt ? ` until ${new Date(banExpiresAt).toLocaleString()}` : "" }}{{ banReason ? `: ${banReason}` : "." }}
      </p>
      <p class="hint">
        You can still log in to browse ScratchBox, but you won't be able to
        comment, like, or create/edit projects while banned.
      </p>
      <button @click="goToSite">Continue</button>
    </template>

    <p class="terms-notice">
      By logging in, you agree to ScratchBox's
      <NuxtLink to="/terms">Terms of Service</NuxtLink>
      and <NuxtLink to="/rules">Rules</NuxtLink>.
    </p>
  </div>
</template>
<style src="~/assets/css/login.css"></style>
