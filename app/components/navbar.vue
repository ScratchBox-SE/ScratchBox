<script setup lang="ts">
const user = await useCurrentUser();

const { data: profilePicture } = await useAsyncData(
  `profile-${user.username}`,
  async () => {
    return await getProfilePicture(user.username);
  },
  {
    watch: [() => user?.username],
    immediate: !!user?.username,
  },
);

const upload = useTemplateRef("upload") as Ref<HTMLInputElement>;

const search = ref(useRoute().query.q || "");

const { currentTheme, toggleTheme } = useTheme();

const { findBlockedWordError } = useBlockedWordCheck();
const errorMessage = (e: unknown, fallback: string) =>
  (e as { data?: { statusMessage?: string } })?.data?.statusMessage ??
    fallback;

const uploading = ref(false);
const uploadProgress = ref(0);
const uploadProcessing = ref(false);

const uploadProject = (form: FormData) =>
  new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      uploadProgress.value = Math.round((e.loaded / e.total) * 100);
    };
    xhr.upload.onload = () => {
      uploadProgress.value = 100;
      uploadProcessing.value = true;
    };
    xhr.onload = () => {
      let body: unknown;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        body = xhr.responseText;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as string);
      } else {
        reject({ data: body as { statusMessage?: string } });
      }
    };
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(form);
  });

const onUpload = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const blockedWordError = await findBlockedWordError({
    "Project name (taken from the file name)": file.name.replace(
      /\.[^.]+$/,
      "",
    ),
  });

  try {
    if (!blockedWordError) {
      const form = new FormData();
      form.append("file", file, file.name);
      uploadProgress.value = 0;
      uploadProcessing.value = false;
      uploading.value = true;
      await navigateTo(`/project/${await uploadProject(form)}`);
      return;
    }
    alert(blockedWordError);
  } catch (err) {
    alert(errorMessage(err, "Failed to upload project"));
  } finally {
    uploading.value = false;
  }

  input.value = "";
};

const editorURL = import.meta.dev
  ? "http://localhost:8601"
  : `https://editor.${useRequestURL().hostname}`;

const createDialogOpen = ref(false);
const createProjectName = ref("");
const createProjectError = ref("");

const createProject = async () => {
  createProjectError.value = "";

  const blockedWordError = await findBlockedWordError({
    "Project name": createProjectName.value,
  });
  if (blockedWordError) {
    createProjectError.value = blockedWordError;
    return;
  }

  try {
    await navigateTo(
      `${editorURL}/#${await $fetch("/api/create", {
        method: "POST",
        body: { name: createProjectName.value },
      })}`,
      { external: true },
    );
  } catch (e) {
    createProjectError.value = errorMessage(e, "Failed to create project");
  }
};

let userRoles: string[] = [];
if (user.loggedIn) {
  try {
    const res = await $fetch(`/api/user/${user.username}/roles`, {
      method: "GET",
      headers: useRequestHeaders(["cookie"]),
    });
    userRoles = res ?? [];
  } catch {}
}

const canModerate = (userRoles.includes("admin") ||
  userRoles.includes("moderator")) && !userRoles.includes("banned");

const isDropdownOpen = ref(false);
const dropdownRef = useTemplateRef("dropdownRef");

const isMenuOpen = ref(false);
const mobileMenuRef = useTemplateRef("mobileMenuRef");

const isMobileDropdownOpen = ref(false);

const closeIfClickedOutside = (event: Event) => {
  if (
    dropdownRef.value &&
    !dropdownRef.value.contains(event.target as HTMLElement)
  ) {
    isDropdownOpen.value = false;
  }

  if (
    mobileMenuRef.value &&
    !mobileMenuRef.value.contains(event.target as HTMLElement)
  ) {
    isMenuOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener("click", closeIfClickedOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", closeIfClickedOutside);
});
</script>
<template>
  <nav>
    <!-- FIXME: combine all of this mess somehow -->
    <div class="desktop">
      <NuxtLink to="/"><img src="/scratchbox-logo-full.svg" alt="ScratchBox" />
      </NuxtLink>
      <ClientOnly>
        <a href="javascript:void(0);" @click="toggleTheme">
          <Icon v-if='currentTheme === "light"' name="ri:moon-fill" />
          <Icon v-else name="ri:sun-line" />
        </a>
      </ClientOnly>
      <template v-if="user.loggedIn">
        <a href="javascript:void(0);" @click="createDialogOpen = true"
        >Create</a>
      </template>
      <NuxtLink v-else :to="editorURL">Create</NuxtLink>
      <NuxtLink to="/explore">Explore</NuxtLink>
      <NuxtLink to="/news">News</NuxtLink>
      <NuxtLink v-if="canModerate" to="/admin"
      >Moderate</NuxtLink>
      <NuxtLink v-if="canModerate" to="/reports"
      >Reports</NuxtLink>
      <input
        type="search"
        placeholder="Search..."
        v-model="search"
        @keyup.enter='navigateTo({ path: "/search", query: { q: search } })'
      />
      <div
        ref="dropdownRef"
        id="user-dropdown"
        class="dropdown"
        v-if="user.loggedIn"
      >
        <a
          href="javascript:void(0);"
          @click="isDropdownOpen = !isDropdownOpen"
          :class="{ active: isDropdownOpen }"
        >
          <img :src="profilePicture as string" class="avatar" />
          <span>{{ user?.username }}</span>
          <Icon name="ri:arrow-down-s-fill" />
        </a>
        <Transition name="fade">
          <div v-if="isDropdownOpen">
            <a href="javascript:void(0);" @click="upload.click()">Upload</a>
            <NuxtLink :to="`/user/${user.username}`">Profile</NuxtLink>
            <NuxtLink to="/settings">Settings</NuxtLink>
            <a href="/api/auth/logout">Log Out</a>
          </div>
        </Transition>
      </div>
      <NuxtLink to="/login" v-else>Log In</NuxtLink>
    </div>
    <div class="mobile" ref="mobileMenuRef">
      <div class="bar">
        <NuxtLink to="/"><img
            src="/scratchbox-logo-full.svg"
            alt="ScratchBox"
          />
        </NuxtLink>
        <div class="menu-buttons">
          <ClientOnly>
            <a href="javascript:void(0);" @click="toggleTheme">
              <Icon v-if='currentTheme === "light"' name="ri:moon-fill" />
              <Icon v-else name="ri:sun-line" />
            </a>
          </ClientOnly>
          <a href="javascript:void(0);" @click="isMenuOpen = !isMenuOpen">
            <Icon v-if="isMenuOpen" name="ri:close-large-fill" />
            <Icon v-else name="ri:menu-fill" />
          </a>
        </div>
      </div>
      <Transition name="fade">
        <div class="items" v-if="isMenuOpen">
          <input
            type="search"
            placeholder="Search..."
            v-model="search"
            @keyup.enter='navigateTo({ path: "/search", query: { q: search } })'
          />
          <template v-if="user.loggedIn">
            <a href="javascript:void(0);" @click="createDialogOpen = true"
            >Create</a>
          </template>
          <NuxtLink v-else :to="editorURL">Create</NuxtLink>
          <NuxtLink to="/explore">Explore</NuxtLink>
          <NuxtLink to="/news">News</NuxtLink>
          <NuxtLink v-if="canModerate" to="/admin"
          >Moderate</NuxtLink>
          <NuxtLink v-if="canModerate" to="/reports"
          >Reports</NuxtLink>
          <div class="dropdown" v-if="user.loggedIn">
            <a
              href="javascript:void(0);"
              @click="isMobileDropdownOpen = !isMobileDropdownOpen"
              :class="{ active: isMobileDropdownOpen }"
            >
              <img :src="profilePicture as string" class="avatar" />
              <span>{{ user?.username }}</span>
              <Icon name="ri:arrow-down-s-fill" />
            </a>
            <Transition name="fade">
              <div v-if="isMobileDropdownOpen">
                <a href="javascript:void(0);" @click="upload.click()">Upload</a>
                <NuxtLink :to="`/user/${user.username}`">Profile</NuxtLink>
                <NuxtLink to="/settings">Settings</NuxtLink>
                <a href="/api/auth/logout">Log Out</a>
              </div>
            </Transition>
          </div>
          <NuxtLink to="/login" v-else>Log In</NuxtLink>
        </div>
      </Transition>
    </div>
    <Dialog title="Create Project" v-model:open="createDialogOpen">
      <input
        type="text"
        placeholder="Project Name..."
        v-model="createProjectName"
        @input="createProjectError = ''"
      />
      <p class="create-error" v-if="createProjectError">
        {{ createProjectError }}
      </p>
      <button @click="createProject">Create</button>
    </Dialog>
    <div class="upload-progress" v-if="uploading" role="progressbar"
      :aria-valuenow="uploadProcessing ? undefined : uploadProgress"
      aria-valuemin="0" aria-valuemax="100">
      <span>{{ uploadProcessing ? "Processing..." : `Uploading... ${uploadProgress}%` }}</span>
      <div class="upload-progress-track">
        <div
          class="upload-progress-bar"
          :class="{ indeterminate: uploadProcessing }"
          :style="{ width: uploadProgress + '%' }"
        />
      </div>
    </div>
    <input
      type="file"
      hidden
      ref="upload"
      accept=".sb3,.sb2,.sb"
      @input="onUpload"
    />
  </nav>
</template>
<style>
/* FIXME: clean up the css as well */

.upload-progress {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 1000;
  width: 16rem;
  padding: 0.75rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-radius: 0.5rem;
  background: var(--color-card-background);
  box-shadow: 0 0.25rem 0.75rem rgba(0, 0, 0, 0.25);

  .upload-progress-track {
    height: 0.5rem;
    overflow: hidden;
    border-radius: 0.25rem;
    background: var(--color-secondary-background);
  }

  .upload-progress-bar {
    height: 100%;
    background: var(--color-primary);
    transition: width 100ms linear;

    &.indeterminate {
      animation: upload-pulse 1s ease-in-out infinite alternate;
    }
  }
}

@keyframes upload-pulse {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.4;
  }
}

.create-error {
  padding: 0.5rem;
  border-radius: 0.25rem;
  color: var(--color-error);
  text-align: center;
  background-color: var(--color-error-background);
}

.dropdown {
  position: relative;
  flex-shrink: 0;

  & > div {
    width: 100%;
    min-width: 6rem;
    right: 0;
    position: absolute;
    background-color: var(--color-primary);
    border-radius: 0 0 0.5rem 0.5rem;
    box-shadow: 0 0.25rem 0.5rem rgba(0, 0, 0, 0.125);

    & > a {
      height: 2.5rem;
      font-weight: unset;
    }
  }
}

nav {
  display: flex;
  position: fixed;
  width: 100%;
  top: 0;
  z-index: 100;

  & .desktop,
  & .mobile > .bar,
  & .mobile > .bar > .menu-buttons,
  & .mobile > .items {
    display: flex;
    background: var(--color-primary);
  }

  & .mobile {
    position: relative;
  }

  & .mobile > .bar {
    width: 100%;
    justify-content: space-between;
  }

  & .mobile > items {
    position: absolute;
  }

  & .mobile,
  & .mobile > .items {
    flex-direction: column;
  }

  & .desktop,
  & .mobile > .bar {
    height: 3rem;
  }

  & .mobile > .bar > .menu-buttons > * {
    width: 3rem;
    height: 3rem;
  }

  & .mobile > .items > *:not(input) {
    height: 2.5rem;
  }

  &,
  & .desktop,
  & .mobile,
  & .mobile > .items {
    width: 100%;
    justify-content: center;

    & > input {
      font-size: 0.875rem;
      background: rgba(0, 0, 0, 0.125);
      color: var(--color-primary-text);
      border: none;
      outline: none;
      margin: 0.25rem 0.5rem;
      padding: 0.5rem;
      border-radius: 0.5rem;
      width: 100%;
      max-width: 25rem;
      transition: 100ms background ease-in-out;

      &::placeholder {
        color: var(--color-primary-text);
        opacity: 50%;
      }

      &:active,
      &:focus {
        background: rgba(0, 0, 0, 0.25);
      }
    }
  }

  & .mobile > .items > input {
    margin: 0.5rem 0.75rem;
    padding: 0.5rem 0.75rem;
    width: calc(100% - 1.5rem);
    max-width: unset;
  }

  & .mobile > .items > .dropdown > div {
    border-radius: 0;
    box-shadow: unset;

    & > a {
      height: 2rem;
      padding: 1rem 3rem;
    }
  }

  & img {
    height: 1.6rem;
  }

  & * {
    color: var(--color-primary-text);
  }

  & a {
    padding: 1rem;
    font-weight: bold;
    font-size: 0.875rem;
    text-decoration: none;
    display: flex;
    align-items: center;
    height: 100%;
    color: var(--color-primary-text);
    transition: 50ms background ease-in-out;
    gap: 0.5rem;

    &:hover,
    &.active {
      background: rgba(0, 0, 0, 0.125);
    }

    & img.avatar {
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 0.5rem;
    }
  }

  & .mobile {
    display: none;
  }

  @media (max-width: 640px) {
    & .desktop {
      display: none;
    }

    & .mobile {
      display: flex;
    }
  }
}

@media (max-width: 800px) {
  #user-dropdown a > span:not(.iconify) {
    display: none;
  }
}
</style>
