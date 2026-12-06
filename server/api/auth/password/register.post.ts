export default defineEventHandler(async (event) => {
  const body = await readBody<{ username?: unknown; password?: unknown }>(
    event,
  ).catch(() => null);

  if (!checkRateLimit("register", 30, 60 * 60 * 1000)) {
    throw httpError(429, "Too many signups right now. Try again later.");
  }

  const password = assertValidPassword(body?.password);
  const username = await assertUsernameAvailable(body?.username);

  createUser(username, { passwordHash: await hashPassword(password) });
  startSession(event, username);

  return { username };
});
