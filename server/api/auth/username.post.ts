export default defineEventHandler(async (event) => {
  const current = requireUsername(event);
  await assertNotBanned(current);

  const body = await readBody<{ username?: unknown }>(event).catch(() => null);

  const user = await getUser(current);
  if (!user) throw httpError(404, "Account not found");

  if (typeof body?.username !== "string") {
    throw httpError(400, "Invalid body structure");
  }
  const caseOnly = body.username.toLowerCase() === user.username.toLowerCase();

  if (body.username === user.username) {
    throw httpError(400, "That's already your username");
  }

  if (!caseOnly) {
    const next = nextRenameAt(user);
    if (next && next > new Date()) {
      throw httpError(
        429,
        `You can change your username again on ${
          next.toLocaleDateString("en-US")
        }`,
      );
    }
  }

  let newName = body.username;
  if (caseOnly) {
    if (!USERNAME_RE.test(newName)) throw httpError(400, "Invalid username");
  } else {
    newName = await assertUsernameAvailable(newName, {
      forUser: user.username,
    });
  }

  renameUser(user.username, newName);
  startSession(event, newName);

  return { username: newName };
});
