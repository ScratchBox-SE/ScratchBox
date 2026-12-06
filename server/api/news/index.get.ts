import { and, desc, inArray, sql } from "drizzle-orm";
import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";

export default defineEventHandler(async (event) => {
  const query = getQuery<{ p?: string; ps?: string; tags?: string }>(event);
  const pageSize = Math.min(Math.max(Number(query.ps || "10"), 1), 50);
  const offset = (Math.max(Number(query.p || "1"), 1) - 1) * pageSize;

  const tags = [
    ...new Set(
      (query.tags || "").split(",").map((t) => t.trim().toLowerCase()).filter(
        Boolean,
      ),
    ),
  ];

  const rows = await db.select().from(schema.news)
    .where(
      tags.length
        ? inArray(
          schema.news.id,
          db.select({ id: schema.newsTags.newsId }).from(schema.newsTags)
            .where(inArray(sql`lower(${schema.newsTags.tag})`, tags))
            .groupBy(schema.newsTags.newsId)
            .having(
              sql`count(distinct lower(${schema.newsTags.tag})) = ${tags.length}`,
            ),
        )
        : undefined,
    )
    .orderBy(desc(schema.news.createdAt), desc(schema.news.id))
    .limit(pageSize + 1)
    .offset(offset);

  const page = paginate(event, rows, pageSize);
  const tagsById = await loadTags(page.map((row) => row.id));

  return await Promise.all(
    page.map((row) => toNewsDto(row, tagsById.get(row.id) ?? [])),
  );
});
