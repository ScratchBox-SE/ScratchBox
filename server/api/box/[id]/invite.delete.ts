import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);

  const body = await readBody<{ user?: unknown }>(event).catch(() => null);
  const target = typeof body?.user === "string" ? body.user : username;

  if (target !== username) {
    assertBoxManager(await getBoxRole(box, username));
  }

  await db.delete(schema.boxInvites).where(
    and(
      eq(schema.boxInvites.boxId, box.id),
      eq(schema.boxInvites.user, target),
    ),
  );
});
