import { eq } from "drizzle-orm";
import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertCanModerate(username);

  const item = await getNewsOrThrow(parseNewsId(event));
  const { title, content, tags } = await readNewsBody(event);

  await db.update(schema.news).set({ title, content, updatedAt: new Date() })
    .where(eq(schema.news.id, item.id));
  if (tags) setNewsTags(item.id, tags);
});
