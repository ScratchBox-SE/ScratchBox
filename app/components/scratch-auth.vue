<script setup lang="ts">
const props = defineProps<{ link?: boolean }>();
const emit = defineEmits<{
  done: [
    result: {
      linked?: boolean;
      needsSignup?: boolean;
      banned?: boolean;
      banReason?: string | null;
      banExpiresAt?: string | null;
    },
  ];
}>();

const status = ref<"loading" | "waiting" | "expired" | "error">("loading");
const publicCode = ref("");
const projectId = ref<string>();
const privateCode = ref("");
const copied = ref(false);

let pollTimer: ReturnType<typeof setInterval> | undefined;
let copiedTimer: ReturnType<typeof setTimeout> | undefined;

const copyCode = async () => {
  await navigator.clipboard.writeText(publicCode.value);
  copied.value = true;
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => (copied.value = false), 2000);
};

const poll = () => {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    try {
      const data = await $fetch("/api/auth/status", {
        query: { privateCode: privateCode.value },
      });
      if (data.valid) {
        clearInterval(pollTimer);
        emit("done", data);
      } else if (data.expired) {
        clearInterval(pollTimer);
        status.value = "expired";
      }
    } catch {
    }
  }, 4000);
};

const start = async () => {
  status.value = "loading";
  try {
    const data = await $fetch("/api/auth/start", {
      method: "POST",
      body: { link: props.link },
    });
    publicCode.value = data.publicCode;
    projectId.value = data.projectId;
    privateCode.value = data.privateCode;
    status.value = "waiting";
    poll();
  } catch {
    status.value = "error";
  }
};

onMounted(start);
onUnmounted(() => {
  clearInterval(pollTimer);
  clearTimeout(copiedTimer);
});
</script>
<template>
  <div class="scratch-auth">
    <p v-if="status === 'loading'">Setting things up...</p>

    <template v-else-if="status === 'waiting'">
      <ol>
        <li>
          Open
          <a
            :href="`https://scratch.mit.edu/projects/${projectId}/`"
            target="_blank"
          >this Scratch project</a>
          (you'll need to be logged in to Scratch).
        </li>
        <li>Post a comment on the project containing exactly this code:</li>
      </ol>
      <p class="code">
        <span>{{ publicCode }}</span>
        <button
          class="copy"
          type="button"
          :title="copied ? 'Copied!' : 'Copy code'"
          @click="copyCode"
        >
          <Icon :name="copied ? 'ri:check-line' : 'ri:file-copy-line'" />
        </button>
      </p>
      <p class="hint">
        We'll detect your comment automatically, usually within a few
        seconds.
      </p>
    </template>

    <template v-else-if="status === 'expired'">
      <p>This code expired before we saw your comment.</p>
      <button type="button" @click="start">Try Again</button>
    </template>

    <template v-else>
      <p>Something went wrong starting the process.</p>
      <button type="button" @click="start">Try Again</button>
    </template>
  </div>
</template>
<style>
.scratch-auth {
  text-align: center;

  & ol {
    text-align: left;
    margin: 0 auto 1rem;
    max-width: 480px;
  }

  & .code {
    font-family: monospace;
    font-size: 1.5rem;
    font-weight: bold;
    background: var(--color-primary);
    color: var(--color-primary-text);
    padding: 0.75rem 1rem;
    border-radius: 1rem;
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    letter-spacing: 0.05em;

    & span {
      color: var(--color-primary-text);
      word-break: break-all;
    }

    & .copy {
      margin: 0;
      flex-shrink: 0;
      padding: 0.25rem;
      background: none;
      color: inherit;
      font-size: 1.1rem;
      line-height: 1;
    }
  }

  & .hint {
    margin-top: 1rem;
    opacity: 0.8;
    font-size: 0.9rem;
  }
}
</style>
