import type { Provider } from "../../utils/accounts";
import { and, eq } from "drizzle-orm";
import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  const body = await readBody<{ provider?: unknown }>(event).catch(() => null);

  if (!PROVIDERS.includes(body?.provider as Provider)) {
    throw httpError(400, "Invalid body structure");
  }

  const user = await getUser(username);
  if (!user) throw httpError(404, "Account not found");

  const identities = await getIdentities(user.username);
  if (!identities.some((i) => i.provider === body!.provider)) {
    throw httpError(404, "That login isn't linked to your account");
  }

  if (identities.length + (user.passwordHash ? 1 : 0) <= 1) {
    throw httpError(
      400,
      "That's your only way to log in. Add another login method first.",
    );
  }

  await db.delete(schema.authIdentities).where(and(
    eq(schema.authIdentities.user, user.username),
    eq(schema.authIdentities.provider, body!.provider as string),
  ));

  return { ok: true };
});
