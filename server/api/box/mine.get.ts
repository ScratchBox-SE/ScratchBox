import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";
import { eq, or, sql } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);

  return await db.select({
    id: schema.boxes.id,
    name: schema.boxes.name,
    description: schema.boxes.description,
    type: schema.boxes.type,
    owner: schema.boxes.owner,
    role: sql<
      string
    >`case when boxes.owner = ${username} then 'owner' else box_members.role end`,
  }).from(schema.boxes).leftJoin(
    schema.boxMembers,
    sql`box_members.box_id = boxes.id and box_members.user = ${username}`,
  ).where(
    or(
      eq(schema.boxes.owner, username),
      eq(schema.boxMembers.user, username),
    ),
  ).orderBy(schema.boxes.name);
});
