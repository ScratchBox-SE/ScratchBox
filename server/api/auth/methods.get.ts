export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  const user = await getUser(username);
  if (!user) throw httpError(404, "Account not found");

  return {
    username: user.username,
    hasPassword: !!user.passwordHash,
    nextRenameAt: nextRenameAt(user),
    identities: (await getIdentities(user.username)).map((i) => ({
      provider: i.provider,
      label: i.provider === "scratch" ? i.externalId : null,
    })),
    available: enabledOAuthProviders(),
  };
});
