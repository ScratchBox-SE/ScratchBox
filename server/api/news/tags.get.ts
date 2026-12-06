import { desc, sql } from "drizzle-orm";
import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";

export default defineEventHandler(async () => {
  return await db.select({
    tag: sql<string>`min(${schema.newsTags.tag})`,
    count: sql<number>`count(*)`,
  }).from(schema.newsTags)
    .groupBy(sql`lower(${schema.newsTags.tag})`)
    .orderBy(desc(sql`count(*)`), sql`lower(${schema.newsTags.tag})`)
    .limit(50);
});
