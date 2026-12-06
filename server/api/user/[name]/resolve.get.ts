import { eq } from "drizzle-orm";
import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";

export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, "name") ?? "";

  const user = await getUser(name);
  if (user) return { username: user.username };

  const held = (await db.select().from(schema.usernameReservations).where(
    eq(schema.usernameReservations.usernameKey, name.toLowerCase()),
  ))[0];
  if (held && held.expiresAt > new Date()) {
    return { username: held.user, renamedFrom: name };
  }

  throw httpError(404, "User not found");
});
