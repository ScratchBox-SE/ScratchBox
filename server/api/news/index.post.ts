import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertCanModerate(username);

  const { title, content, tags } = await readNewsBody(event);

  const [created] = await db.insert(schema.news).values({
    title,
    content,
    author: username,
  }).returning({ id: schema.news.id });

  if (tags?.length) setNewsTags(created.id, tags);

  return { id: created.id };
});
