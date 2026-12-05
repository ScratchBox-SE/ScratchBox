import sharp from "sharp";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  assertBoxManager(await getBoxRole(box, username));

  const file = await readUploadedFile(event);

  let processed: Buffer;
  try {
    processed = await sharp(file.data).resize({ width: 408, height: 306 })
      .png().toBuffer();
  } catch {
    throw createError({
      statusCode: 415,
      statusMessage: "Couldn't read that image",
    });
  }

  await storeBufferLocally(processed, `${box.id}.png`, "/box-thumbnails");
});
