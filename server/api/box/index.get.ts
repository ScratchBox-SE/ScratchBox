import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";
import { and, desc, eq, sql } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const query = getQuery<{ p?: string; ps?: string; q?: string }>(event);
  const pageSize = Math.min(Number(query.ps || "20"), 50);
  const offset = (Math.max(Number(query.p || "1"), 1) - 1) * pageSize;

  const search = query.q?.trim();
  const escaped = search?.replace(/[\\%_]/g, "\\$&");

  const rows = await db.select({
    id: schema.boxes.id,
    name: schema.boxes.name,
    description: schema.boxes.description,
    type: schema.boxes.type,
    owner: schema.boxes.owner,
    projects: sql<
      number
    >`(select count(*) from box_projects bp join projects p on p.id = bp.project_id where bp.box_id = boxes.id)`,
  }).from(schema.boxes)
    .where(
      and(
        eq(schema.boxes.type, "public"),
        escaped
          ? sql`${schema.boxes.name} like ${"%" + escaped + "%"} escape '\\'`
          : undefined,
      ),
    )
    .orderBy(desc(schema.boxes.createdAt))
    .limit(pageSize + 1)
    .offset(offset);

  return paginate(event, rows, pageSize);
});
