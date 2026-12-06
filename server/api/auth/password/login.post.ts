export default defineEventHandler(async (event) => {
  const body = await readBody<{ username?: unknown; password?: unknown }>(
    event,
  ).catch(() => null);

  if (
    typeof body?.username !== "string" || typeof body?.password !== "string" ||
    body.password.length > PASSWORD_MAX
  ) {
    throw httpError(400, "Invalid body structure");
  }

  assertLoginRateLimit(`user:${body.username.toLowerCase()}`, 10);
  assertLoginRateLimit("global", 300);

  const user = await getUser(body.username);
  const ok = await verifyPassword(body.password, user?.passwordHash);
  if (!user || !ok) {
    throw httpError(401, "Wrong username or password");
  }

  startSession(event, user.username);

  const ban = await getActiveBan(user.username);

  return {
    username: user.username,
    banned: !!ban,
    banReason: ban?.description ?? null,
    banExpiresAt: ban?.expiresAt ?? null,
  };
});
