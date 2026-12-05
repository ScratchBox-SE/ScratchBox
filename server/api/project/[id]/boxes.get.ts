import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq, or, sql } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = getOptionalUsername(event);

  return await db.select({
    id: schema.boxes.id,
    name: schema.boxes.name,
    type: schema.boxes.type,
  }).from(schema.boxProjects).innerJoin(
    schema.boxes,
    eq(schema.boxes.id, schema.boxProjects.boxId),
  ).where(
    and(
      eq(schema.boxProjects.projectId, getRouterParam(event, "id") as string),
      or(
        eq(schema.boxes.type, "public"),
        username ? eq(schema.boxes.owner, username) : undefined,
        username
          ? sql`exists (select 1 from box_members bm where bm.box_id = boxes.id and bm.user = ${username})`
          : undefined,
      ),
    ),
  ).orderBy(schema.boxes.name);
});
