export default defineEventHandler(async (event) => {
  const pending = getPendingSignup(event);
  if (!pending) {
    throw httpError(400, "Your signup expired. Log in again to restart it.");
  }

  const body = await readBody<{ username?: unknown }>(event).catch(() => null);

  if (!checkRateLimit("signup", 30, 60 * 60 * 1000)) {
    throw httpError(429, "Too many signups right now. Try again later.");
  }

  const ownsScratchName = pending.provider === "scratch" &&
    typeof body?.username === "string" &&
    body.username.toLowerCase() === pending.externalId;

  const username = await assertUsernameAvailable(body?.username, {
    ownsScratchName,
  });

  if (await findIdentity(pending.provider, pending.externalId)) {
    throw httpError(409, "That login already has an account. Log in again.");
  }

  createUser(username, {
    identity: { provider: pending.provider, externalId: pending.externalId },
  });

  clearPendingSignup(event);
  startSession(event, username);

  return { username };
});
