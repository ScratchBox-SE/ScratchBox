import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);

  if (await getBoxRole(box, username)) {
    throw createError({
      statusCode: 409,
      statusMessage: "You're already in this box",
    });
  }

  const invite = (await db.select().from(schema.boxInvites).where(
    and(
      eq(schema.boxInvites.boxId, box.id),
      eq(schema.boxInvites.user, username),
    ),
  ).limit(1))[0];

  if (!invite) {
    throw createError({
      statusCode: 403,
      statusMessage: "This box is invite only",
    });
  }

  db.transaction((tx) => {
    tx.delete(schema.boxInvites).where(
      and(
        eq(schema.boxInvites.boxId, box.id),
        eq(schema.boxInvites.user, username),
      ),
    ).run();
    tx.insert(schema.boxMembers).values({
      boxId: box.id,
      user: username,
      role: "member",
    }).run();
  });

  setResponseStatus(event, 201);
});
