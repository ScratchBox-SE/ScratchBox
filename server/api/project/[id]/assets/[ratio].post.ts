import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db } from "../../../../utils/drizzle";
import * as schema from "../../../../database/schema";

export default defineEventHandler(async (event) => {
  const project = await requireProjectOwner(event);
  const ratio = parseAssetRatio(getRouterParam(event, "ratio"));
  const file = await readUploadedFile(event);

  const { width, height } = ASSET_RATIOS[ratio];
  let processed: Buffer;
  try {
    processed = await sharp(file.data).resize({ width, height, fit: "cover" })
      .png().toBuffer();
  } catch {
    throw createError({
      statusCode: 415,
      statusMessage: "Couldn't read that image",
    });
  }

  if (ratio !== "4x3") {
    await storeProjectAsset(project.id, ratio, processed);
    return;
  }

  await storeBufferLocally(processed, `${project.id}.png`, "/thumbnails");
  await markThumbnailCustom(project.id);
  await db.update(schema.unistoreData).set({
    revision: (await db.select().from(schema.unistoreData))[0]!.revision + 1,
  });
  await db.update(schema.projects).set({ lastUpdated: new Date() }).where(
    eq(schema.projects.id, project.id),
  );
  await regenTex3DS();
});
