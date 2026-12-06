import { eq } from "drizzle-orm";
import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertCanModerate(username);

  const item = await getNewsOrThrow(parseNewsId(event));

  await deleteFile(`${item.id}.webp`, "/news-images").catch(() => {});
  await db.update(schema.news).set({ hasImage: false, updatedAt: new Date() })
    .where(eq(schema.news.id, item.id));
});
