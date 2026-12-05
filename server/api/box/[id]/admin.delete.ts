import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  assertBoxOwner(await getBoxRole(box, username));

  const target = await readUserBody(event);
  if ((await getBoxRole(box, target)) !== "admin") {
    throw createError({
      statusCode: 404,
      statusMessage: "That user isn't an admin of this box",
    });
  }

  await db.update(schema.boxMembers).set({ role: "member" }).where(
    and(
      eq(schema.boxMembers.boxId, box.id),
      eq(schema.boxMembers.user, target),
    ),
  );
});
