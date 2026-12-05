import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  assertBoxOwner(await getBoxRole(box, username));

  const typed = await readUserBody(event);
  if (typed.toLowerCase() === box.owner.toLowerCase()) {
    throw createError({
      statusCode: 400,
      statusMessage: "The owner already has every permission",
    });
  }

  const target = typed;
  if (!(await getBoxRole(box, target))) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invite them to the box before making them an admin",
    });
  }

  await db.insert(schema.boxMembers).values({
    boxId: box.id,
    user: target,
    role: "admin",
  }).onConflictDoUpdate({
    target: [schema.boxMembers.boxId, schema.boxMembers.user],
    set: { role: "admin" },
  });
});
