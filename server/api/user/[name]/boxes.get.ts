import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq, or, sql } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const user = getRouterParam(event, "name") as string;
  const viewer = getOptionalUsername(event);

  return await db.select({
    id: schema.boxes.id,
    name: schema.boxes.name,
    description: schema.boxes.description,
    type: schema.boxes.type,
    owner: schema.boxes.owner,
    role: sql<
      string
    >`case when boxes.owner = ${user} then 'owner' else box_members.role end`,
  }).from(schema.boxes).leftJoin(
    schema.boxMembers,
    sql`box_members.box_id = boxes.id and box_members.user = ${user}`,
  ).where(
    and(
      or(eq(schema.boxes.owner, user), eq(schema.boxMembers.user, user)),
      viewer === user ? undefined : eq(schema.boxes.type, "public"),
    ),
  ).orderBy(schema.boxes.name);
});
