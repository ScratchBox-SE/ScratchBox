import { createReadStream } from "node:fs";
import fs from "node:fs/promises";

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, "id") as string;
  const ratio = parseAssetRatio(getRouterParam(event, "ratio"));
  const filePath = projectAssetPath(projectId, ratio);

  setHeader(event, "Content-Type", "image/png");
  setHeader(event, "Cache-Control", "no-cache");

  try {
    await fs.access(filePath, fs.constants.F_OK);
    setHeader(event, "X-Asset-Generated", "false");
    return sendStream(event, createReadStream(filePath));
  } catch {}

  const generated = await getGeneratedAsset(projectId, ratio);
  if (!generated) {
    throw createError({ statusCode: 404, statusMessage: "Asset not found." });
  }

  setHeader(event, "X-Asset-Generated", "true");
  return sendStream(event, createReadStream(generated));
});
