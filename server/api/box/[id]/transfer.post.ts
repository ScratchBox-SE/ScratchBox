import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  assertBoxOwner(await getBoxRole(box, username));

  const typed = await readUserBody(event);
  if (typed.toLowerCase() === username.toLowerCase()) {
    throw createError({
      statusCode: 400,
      statusMessage: "You already own this box",
    });
  }

  const target = typed;
  if (!(await getBoxRole(box, target))) {
    throw createError({
      statusCode: 400,
      statusMessage: "Ownership can only be transferred to a member",
    });
  }
  await assertTargetNotBanned(target);

  db.transaction((tx) => {
    tx.update(schema.boxes).set({ owner: target }).where(
      eq(schema.boxes.id, box.id),
    ).run();
    tx.delete(schema.boxMembers).where(
      and(
        eq(schema.boxMembers.boxId, box.id),
        eq(schema.boxMembers.user, target),
      ),
    ).run();
    tx.delete(schema.boxInvites).where(
      and(
        eq(schema.boxInvites.boxId, box.id),
        eq(schema.boxInvites.user, target),
      ),
    ).run();
    tx.insert(schema.boxMembers).values({
      boxId: box.id,
      user: username,
      role: "admin",
    }).onConflictDoUpdate({
      target: [schema.boxMembers.boxId, schema.boxMembers.user],
      set: { role: "admin" },
    }).run();
  });
});
