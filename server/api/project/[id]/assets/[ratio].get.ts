import { createReadStream } from "node:fs";
import fs from "node:fs/promises";

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, "id") as string;
  const ratio = parseAssetRatio(getRouterParam(event, "ratio"));
  const width = parseAssetWidth(getQuery(event).w);
  const filePath = projectAssetPath(projectId, ratio);

  setHeader(event, "Content-Type", "image/png");
  setHeader(event, "Cache-Control", "no-cache");

  const exists = await fs.access(filePath, fs.constants.F_OK).then(
    () => true,
    () => false,
  );

  const file = width
    ? await getSizedAsset(projectId, ratio, width)
    : exists
    ? filePath
    : await getGeneratedAsset(projectId, ratio);
  if (!file) {
    throw createError({ statusCode: 404, statusMessage: "Asset not found." });
  }

  setHeader(event, "X-Asset-Generated", String(!exists));
  return sendStream(event, createReadStream(file));
});
