import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  const role = await getBoxRole(box, username);
  assertBoxManager(role);

  const target = await readUserBody(event);
  const targetRole = await getBoxRole(box, target);

  if (targetRole !== "member" && targetRole !== "admin") {
    throw createError({
      statusCode: 404,
      statusMessage: "That user isn't a member of this box",
    });
  }
  if (targetRole === "admin" && role !== "owner") {
    throw createError({
      statusCode: 403,
      statusMessage: "Only the box owner can remove admins",
    });
  }

  await db.delete(schema.boxMembers).where(
    and(
      eq(schema.boxMembers.boxId, box.id),
      eq(schema.boxMembers.user, target),
    ),
  );
});
