import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  const role = await getBoxRole(box, username);

  if (role === "owner") {
    throw createError({
      statusCode: 400,
      statusMessage: "Transfer ownership before leaving your box",
    });
  }
  if (!role) {
    throw createError({
      statusCode: 400,
      statusMessage: "You're not in this box",
    });
  }

  await db.delete(schema.boxMembers).where(
    and(
      eq(schema.boxMembers.boxId, box.id),
      eq(schema.boxMembers.user, username),
    ),
  );
});
