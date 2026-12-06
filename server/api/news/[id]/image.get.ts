import { createReadStream } from "fs";
import fs from "fs/promises";

export default defineEventHandler(async (event) => {
  const item = await getNewsOrThrow(parseNewsId(event));

  const filePath = getFileLocally(`${item.id}.webp`, "/news-images");
  if (
    !item.hasImage || !(await fs.access(filePath).then(() => true, () => false))
  ) {
    throw httpError(404, "Image not found");
  }

  setHeader(event, "Content-Type", "image/webp");
  setHeader(event, "Cache-Control", "no-cache");

  return sendStream(event, createReadStream(filePath));
});
