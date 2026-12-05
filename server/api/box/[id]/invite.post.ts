import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  assertBoxManager(await getBoxRole(box, username));

  const target = await assertScratchUserExists(await readUserBody(event));
  await assertTargetNotBanned(target);

  if (await getBoxRole(box, target)) {
    throw createError({
      statusCode: 409,
      statusMessage: "That user is already in this box",
    });
  }

  await db.insert(schema.boxInvites).values({
    boxId: box.id,
    user: target,
    invitedBy: username,
  }).onConflictDoNothing();

  setResponseStatus(event, 201);
});
