<script setup lang="ts">
type MemberAction = "invite" | "transfer";

const boxId = useRoute().params.id as string;
const user = await useCurrentUser();
const { findBlockedWordError } = useBlockedWordCheck();

const { data: box, error: fetchError, refresh } = await useFetch<{
  id: string;
  name: string;
  description: string;
  type: "public" | "private";
  owner: string;
  createdAt: string;
  role: "owner" | "admin" | "member" | null;
  customThumbnail: boolean;
  invited: boolean;
  canAdd: boolean;
  projects: {
    id: string;
    name: string;
    description: string;
    user: string;
    addedBy: string;
  }[];
  members: { user: string; role: "admin" | "member" }[];
  invites?: { user: string; invitedBy: string }[];
}>(`/api/box/${boxId}`, { headers: useRequestHeaders(["cookie"]) });

if (fetchError.value) {
  throw createError(fetchError.value);
}

const errorMessage = (e: unknown, fallback: string) =>
  (e as { data?: { statusMessage?: string } })?.data?.statusMessage ??
    fallback;

const isOwner = computed(() => box.value?.role === "owner");
const isManager = computed(() => isOwner.value || box.value?.role === "admin");
const isPrivate = computed(() => box.value?.type === "private");

const admins = computed(() =>
  box.value?.members.filter((m) => m.role === "admin") ?? []
);
const regularMembers = computed(() =>
  box.value?.members.filter((m) => m.role === "member") ?? []
);

const act = async (
  path: string,
  method: "POST" | "DELETE" | "PATCH",
  body?: Record<string, unknown>,
) => {
  try {
    await $fetch(`/api/box/${boxId}${path}`, { method, body });
    await refresh();
    return true;
  } catch (e) {
    alert(errorMessage(e, "Something went wrong"));
    return false;
  }
};

const canRemove = (project: { user: string }) =>
  isManager.value || project.user === user.username;

const removeProject = (projectId: string) => {
  if (!confirm("Remove this project from the box?")) return;
  act("/projects", "DELETE", { projectId });
};

const kick = (name: string) => {
  if (!confirm(`Remove ${name} from the box?`)) return;
  act("/member", "DELETE", { user: name });
};

const toggleType = async () => {
  const toPrivate = !isPrivate.value;
  const message = toPrivate
    ? "Make this box private? It will be unlisted from Explore and Search, but anyone with the link can still view it."
    : "Make this box public? It will be listed on Explore and Search.";
  if (!confirm(message)) return;
  await act("", "PATCH", { type: toPrivate ? "private" : "public" });
};

const leave = async () => {
  if (!confirm("Leave this box?")) return;
  await act("/leave", "POST");
};

const deleteBox = async () => {
  if (!confirm("Delete this box? Projects will stay, but the box is gone.")) {
    return;
  }
  try {
    await $fetch(`/api/box/${boxId}`, { method: "DELETE" });
    await navigateTo("/explore?type=boxes");
  } catch (e) {
    alert(errorMessage(e, "Failed to delete box"));
  }
};

const addDialogOpen = ref(false);
const addableProjects = ref<{ id: string; name: string }[]>([]);
const addLoading = ref(false);
const addError = ref("");

const openAddDialog = async () => {
  addDialogOpen.value = true;
  addError.value = "";
  addLoading.value = true;
  try {
    const mine = await $fetch<{
      public: { id: string; name: string }[];
      private?: { id: string; name: string }[];
    }>(`/api/user/${user.username}/projects`);
    const inBox = new Set(box.value?.projects.map((p) => p.id));
    addableProjects.value = [...mine.public, ...(mine.private ?? [])].filter(
      (p) => !inBox.has(p.id),
    );
  } catch (e) {
    addError.value = errorMessage(e, "Failed to load your projects");
  } finally {
    addLoading.value = false;
  }
};

const addProject = async (projectId: string) => {
  try {
    await $fetch(`/api/box/${boxId}/projects`, {
      method: "POST",
      body: { projectId },
    });
    addableProjects.value = addableProjects.value.filter((p) =>
      p.id !== projectId
    );
    await refresh();
  } catch (e) {
    addError.value = errorMessage(e, "Failed to add project");
  }
};

const editDialogOpen = ref(false);
const editName = ref("");
const editDescription = ref("");
const editError = ref("");

const openEditDialog = () => {
  editName.value = box.value?.name ?? "";
  editDescription.value = box.value?.description ?? "";
  editError.value = "";
  editDialogOpen.value = true;
};

const thumbnailUpload = useTemplateRef(
  "thumbnailUpload",
) as Ref<HTMLInputElement>;
const thumbnailVersion = ref(0);

const uploadThumbnail = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const form = new FormData();
  form.append("file", file, file.name);
  try {
    await $fetch(`/api/box/${boxId}/thumbnail`, { method: "POST", body: form });
    thumbnailVersion.value++;
    await refresh();
  } catch (err) {
    editError.value = errorMessage(err, "Failed to upload thumbnail");
  }
  input.value = "";
};

const resetThumbnail = async () => {
  try {
    await $fetch(`/api/box/${boxId}/thumbnail`, { method: "DELETE" });
    thumbnailVersion.value++;
    await refresh();
  } catch (err) {
    editError.value = errorMessage(err, "Failed to reset thumbnail");
  }
};

const saveEdit = async () => {
  const changed: Record<string, string> = {};
  if (editName.value !== box.value?.name) changed["Box name"] = editName.value;
  if (editDescription.value !== box.value?.description) {
    changed["Description"] = editDescription.value;
  }
  const blockedWordError = await findBlockedWordError(changed);
  if (blockedWordError) {
    editError.value = blockedWordError;
    return;
  }

  try {
    await $fetch(`/api/box/${boxId}`, {
      method: "PATCH",
      body: { name: editName.value, description: editDescription.value },
    });
    editDialogOpen.value = false;
    await refresh();
  } catch (e) {
    editError.value = errorMessage(e, "Failed to save");
  }
};

const memberAction = ref<MemberAction | null>(null);
const memberActionName = ref("");
const memberActionError = ref("");

const memberActionInfo = {
  invite: {
    title: "Invite Member",
    button: "Invite",
    path: "/invite",
    method: "POST",
  },
  transfer: {
    title: "Transfer Ownership",
    button: "Transfer",
    path: "/transfer",
    method: "POST",
  },
} as const;

const openMemberAction = (action: MemberAction, name = "") => {
  memberAction.value = action;
  memberActionName.value = name;
  memberActionError.value = "";
};

const submitMemberAction = async () => {
  if (!memberAction.value || !memberActionName.value.trim()) return;
  const info = memberActionInfo[memberAction.value];

  if (
    memberAction.value === "transfer" &&
    !confirm(
      `Transfer this box to ${memberActionName.value.trim()}? You'll become an admin.`,
    )
  ) return;

  try {
    await $fetch(`/api/box/${boxId}${info.path}`, {
      method: info.method,
      body: { user: memberActionName.value.trim() },
    });
    memberAction.value = null;
    await refresh();
  } catch (e) {
    memberActionError.value = errorMessage(e, "Something went wrong");
  }
};

useHead({
  title: `${box.value?.name} - ScratchBox`,
  meta: [
    { property: "og:title", content: box.value?.name },
    { name: "twitter:card", content: "summary" },
  ],
  bodyAttrs: { class: "box-page" },
});
</script>
<template>
  <div class="box" v-if="box">
    <section class="panel box-header">
      <object
        class="thumbnail"
        :key="thumbnailVersion"
        :data="`/api/box/${box.id}/thumbnail?v=${thumbnailVersion}`"
        type="image/png"
      >
        <nuxt-img src="/default-thumbnail.png" />
      </object>
      <div class="info">
        <div class="title">
          <h1>{{ box.name }}</h1>
          <div class="meta">
            <span class="badge">
            <Icon :name="isPrivate ? 'ri:lock-line' : 'ri:global-line'" />
            {{ isPrivate ? "Private" : "Public" }}
          </span>
            <span v-if="box.role" class="badge">{{ box.role }}</span>
            <span>
            Owned by
            <NuxtLink :to="`/user/${box.owner}`">{{ box.owner }}</NuxtLink>
          </span>
          </div>
        </div>
        <MarkdownText v-if="box.description" :markdown="box.description" />
        <div class="actions">
          <template v-if="box.invited">
            <button @click="act('/join', 'POST')">
            <Icon name="ri:check-line" /> Join
          </button>
            <button @click="act('/invite', 'DELETE')">
            <Icon name="ri:close-line" /> Decline
          </button>
          </template>
          <button v-if="box.canAdd" @click="openAddDialog">
          <Icon name="ri:add-line" /> Add Project
        </button>
          <button v-if="isOwner" @click="toggleType">
          <Icon :name="isPrivate ? 'ri:global-line' : 'ri:lock-line'" />
          {{ isPrivate ? "Make Public" : "Make Private" }}
        </button>
          <button v-if="isManager" @click="openEditDialog">
          <Icon name="ri:edit-line" /> Edit
        </button>
          <button v-if="isManager" @click="openMemberAction('invite')">
          <Icon name="ri:user-add-line" /> Invite
        </button>
          <button
            v-if="box.role === 'member' || box.role === 'admin'"
            @click="leave"
          >
          <Icon name="ri:logout-box-line" /> Leave
        </button>
        </div>
      </div>
    </section>
    <section class="panel">
      <h2>Projects</h2>
      <p v-if="box.projects.length === 0">No projects in this box yet.</p>
      <div v-else class="box-projects">
        <div v-for="project in box.projects" :key="project.id" class="entry">
          <Project
            :name="project.name"
            :description="project.description"
            :id="project.id"
          />
          <button
            v-if="canRemove(project)"
            class="remove"
            title="Remove from box"
            @click="removeProject(project.id)"
          >
            <Icon name="ri:close-line" />
          </button>
        </div>
      </div>
    </section>

    <section class="panel">
      <h2>Members</h2>
      <ul class="people">
        <li>
          <NuxtLink :to="`/user/${box.owner}`">{{ box.owner }}</NuxtLink>
          <span class="badge">owner</span>
          <span class="spacer" />
          <button v-if="isOwner" @click="openMemberAction('transfer')">
          Transfer Ownership
        </button>
        </li>
        <li v-for="member in admins" :key="member.user">
          <NuxtLink :to="`/user/${member.user}`">{{ member.user }}</NuxtLink>
          <span class="badge">admin</span>
          <span class="spacer" />
          <button
            v-if="isOwner"
            @click="act('/admin', 'DELETE', { user: member.user })"
          >
          Remove Admin
        </button>
          <button v-if="isOwner" @click="kick(member.user)">Remove</button>
        </li>
        <li v-for="member in regularMembers" :key="member.user">
          <NuxtLink :to="`/user/${member.user}`">{{ member.user }}</NuxtLink>
          <span class="spacer" />
          <button
            v-if="isOwner"
            @click="act('/admin', 'POST', { user: member.user })"
          >
          Make Admin
        </button>
          <button v-if="isManager" @click="kick(member.user)">Remove</button>
        </li>
      </ul>

      <template v-if="box.invites && box.invites.length > 0">
        <h3>Pending Invitations</h3>
        <ul class="people">
          <li v-for="invite in box.invites" :key="invite.user">
            <NuxtLink :to="`/user/${invite.user}`">{{ invite.user }}</NuxtLink>
            <span class="muted">invited by {{ invite.invitedBy }}</span>
            <span class="spacer" />
            <button @click="act('/invite', 'DELETE', { user: invite.user })">
            Rescind
          </button>
          </li>
        </ul>
      </template>

      <div v-if="isOwner" class="actions danger-zone">
        <button class="danger" @click="deleteBox">
        <Icon name="ri:delete-bin-line" /> Delete Box
      </button>
      </div>
    </section>

    <Dialog title="Add Project" v-model:open="addDialogOpen">
      <p v-if="addLoading">Loading...</p>
      <p v-else-if="addableProjects.length === 0 && !addError">
        You don't have any projects that aren't already in this box.
      </p>
      <div class="pick-grid" v-if="addableProjects.length > 0">
        <div v-for="project in addableProjects" :key="project.id"
          class="pick-card">
          <object :data="`/api/project/${project.id}/thumbnail`"
            type="image/png">
            <nuxt-img src="/default-thumbnail.png" />
          </object>
          <span class="name">{{ project.name }}</span>
          <button @click="addProject(project.id)">Add</button>
        </div>
      </div>
      <p class="create-error" v-if="addError">{{ addError }}</p>
    </Dialog>

    <Dialog title="Edit Box" v-model:open="editDialogOpen">
      <input type="text" v-model="editName" maxlength="64" placeholder="Name" />
      <textarea v-model="editDescription" rows="5" placeholder="Description" />
      <p class="create-error" v-if="editError">{{ editError }}</p>
      <template #actions>
        <div class="start">
          <button @click="thumbnailUpload.click()">
            <Icon name="ri:image-line" /> Set Thumbnail
          </button>
          <button v-if="box.customThumbnail" @click="resetThumbnail">
            Use First Project
          </button>
          <input
            type="file"
            hidden
            ref="thumbnailUpload"
            accept="image/*"
            @input="uploadThumbnail"
          />
        </div>
        <button @click="saveEdit">Save</button>
      </template>
    </Dialog>

    <Dialog
      :title="memberAction ? memberActionInfo[memberAction].title : ''"
      :open="memberAction !== null"
      @update:open="memberAction = null"
    >
      <input
        type="text"
        placeholder="Scratch username..."
        v-model="memberActionName"
        @keyup.enter="submitMemberAction"
      />
      <p class="create-error" v-if="memberActionError">
        {{ memberActionError }}
      </p>
      <button @click="submitMemberAction">
        {{ memberAction ? memberActionInfo[memberAction].button : "" }}
      </button>
    </Dialog>
  </div>
</template>
<style>
body.box-page main {
  display: flex;
  justify-content: center;
}

.box {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1rem;

  & h1,
  & h2,
  & h3 {
    margin: 0;
    overflow-wrap: anywhere;
  }

  & .panel {
    background: var(--color-secondary-background);
    border-radius: 1rem;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;

    /* Same trick as the comments: items sit on the page background so they
       stand out from the container. */
    & .project-card {
      background: var(--color-background);

      &:hover {
        background: color-mix(
          in srgb,
          rgba(0, 0, 0, 0.125),
          var(--color-background)
        );
      }
    }
  }

  & .panel.box-header {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: stretch;

    /* Fills the full height of the panel, cropping the image to fit. */
    & .thumbnail {
      width: 12rem;
      min-height: 9rem;
      border-radius: 1rem;
      flex-shrink: 0;
      overflow: hidden;
      object-fit: cover;

      & img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    & .info {
      flex: 1;
      min-width: 14rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;

      & .actions {
        margin-top: auto;
      }
    }
  }

  & .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.5rem;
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

  & .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  & button {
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

    & * {
      color: inherit;
    }

    &.danger {
      background: var(--color-error);
    }
  }

  & .box-projects {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 1rem;

    & .entry {
      position: relative;
      display: flex;
      flex-direction: column;

      & > .project-card {
        flex: 1;
      }

      & .remove {
        position: absolute;
        top: 1.5rem;
        right: 1.5rem;
        padding: 0.25rem;
        border-radius: 50%;
        background: var(--color-error);
      }
    }
  }

  & .people {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;

    & li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      background: var(--color-background);
      padding: 0.5rem 1rem;
      border-radius: 1rem;

      & .badge {
        background: var(--color-secondary-background);
      }
    }

    & .spacer {
      flex: 1;
    }

    & .muted {
      opacity: 0.6;
      font-size: 0.875rem;
    }
  }
}
</style>
