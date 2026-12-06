export const useCanModerate = async () => {
  const headers = useRequestHeaders(["cookie"]);

  const user = await useCurrentUser();
  if (!user.loggedIn) return false;

  try {
    const roles = await $fetch<string[]>(`/api/user/${user.username}/roles`, {
      headers,
    }) ?? [];
    return (roles.includes("admin") || roles.includes("moderator")) &&
      !roles.includes("banned");
  } catch {
    return false;
  }
};
