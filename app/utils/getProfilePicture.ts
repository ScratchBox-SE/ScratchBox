export const getProfilePicture = async (username: string | undefined) => {
  if (!username) return null;

  const data = await $fetch<{ url: string | null }>(
    `/api/user/${encodeURIComponent(username)}/picture`,
  );

  return data.url ?? "/default-avatar.svg";
};
