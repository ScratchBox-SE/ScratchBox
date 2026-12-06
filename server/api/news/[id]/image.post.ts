import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertCanModerate(username);

  const item = await getNewsOrThrow(parseNewsId(event));
  const file = await readUploadedFile(event);

  let processed: Buffer;
  try {
    processed = await sharp(file.data)
      .rotate() // honour EXIF orientation, then the metadata is dropped below
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw httpError(415, "Couldn't read that image");
  }

  await storeBufferLocally(processed, `${item.id}.webp`, "/news-images");
  await db.update(schema.news).set({ hasImage: true, updatedAt: new Date() })
    .where(eq(schema.news.id, item.id));
});
