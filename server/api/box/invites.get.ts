import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";
import { desc, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);

  return await db.select({
    id: schema.boxes.id,
    name: schema.boxes.name,
    owner: schema.boxes.owner,
    invitedBy: schema.boxInvites.invitedBy,
  }).from(schema.boxInvites).innerJoin(
    schema.boxes,
    eq(schema.boxes.id, schema.boxInvites.boxId),
  ).where(eq(schema.boxInvites.user, username))
    .orderBy(desc(schema.boxInvites.createdAt));
});
