import { eq } from "drizzle-orm";
import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  const body = await readBody<{ password?: unknown; current?: unknown }>(event)
    .catch(() => null);

  const user = await getUser(username);
  if (!user) throw httpError(404, "Account not found");

  if (user.passwordHash) {
    assertLoginRateLimit(`user:${username.toLowerCase()}`, 10);
    if (
      typeof body?.current !== "string" ||
      !(await verifyPassword(body.current, user.passwordHash))
    ) {
      throw httpError(403, "Current password is wrong");
    }
  }

  const password = assertValidPassword(body?.password);
  await db.update(schema.users).set({
    passwordHash: await hashPassword(password),
  }).where(eq(schema.users.username, user.username));

  return { ok: true };
});
