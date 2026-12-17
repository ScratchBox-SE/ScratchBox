import fs from "node:fs";
import type { H3Event } from "h3";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db } from "./drizzle";
import * as schema from "../database/schema";

export type AssetRatio = "16x9" | "4x3" | "1x1";

export const ASSET_RATIOS: Record<AssetRatio, {
  aspect: number;
  width: number;
  height: number;
}> = {
  "16x9": { aspect: 16 / 9, width: 1920, height: 1080 },
  "4x3": { aspect: 4 / 3, width: 408, height: 306 },
  "1x1": { aspect: 1, width: 1024, height: 1024 },
};

const ASSETS_LOCATION = "/project-assets";

export const parseAssetRatio = (value: string | undefined): AssetRatio => {
  if (value && value in ASSET_RATIOS) return value as AssetRatio;
  throw createError({
    statusCode: 400,
    statusMessage: "Unknown asset ratio, expected 16x9, 4x3 or 1x1",
  });
};

export const projectAssetPath = (
  projectId: string,
  ratio: AssetRatio,
): string =>
  ratio === "4x3"
    ? getFileLocally(`${projectId}.png`, "/thumbnails")
    : getFileLocally(`${projectId}.${ratio}.png`, ASSETS_LOCATION);

export const storeProjectAsset = async (
  projectId: string,
  ratio: Exclude<AssetRatio, "4x3">,
  data: Buffer,
) => {
  await storeBufferLocally(data, `${projectId}.${ratio}.png`, ASSETS_LOCATION);
};

const GENERATED_LOCATION = `${ASSETS_LOCATION}/generated`;

export const generatedAssetPath = (
  projectId: string,
  ratio: AssetRatio,
): string => getFileLocally(`${projectId}.${ratio}.png`, GENERATED_LOCATION);

export const ASSET_WIDTHS = [64, 96, 128, 192, 256, 384] as const;

export const parseAssetWidth = (value: unknown): number | undefined => {
  if (value === undefined || value === "") return undefined;
  const width = Number(value);
  if (!Number.isInteger(width) || width < 1) {
    throw createError({
      statusCode: 400,
      statusMessage: "Width must be a positive whole number",
    });
  }
  return ASSET_WIDTHS.find((allowed) => allowed >= width);
};

export const sizedAssetPath = (
  projectId: string,
  ratio: AssetRatio,
  width: number,
): string =>
  getFileLocally(`${projectId}.${ratio}.w${width}.png`, GENERATED_LOCATION);

export const clearGeneratedAssets = async (projectId: string) => {
  for (const ratio of Object.keys(ASSET_RATIOS) as AssetRatio[]) {
    await deleteFile(`${projectId}.${ratio}.png`, GENERATED_LOCATION).catch(
      () => {},
    );
    for (const width of ASSET_WIDTHS) {
      await deleteFile(
        `${projectId}.${ratio}.w${width}.png`,
        GENERATED_LOCATION,
      )
        .catch(() => {});
    }
  }
};

export const deleteProjectAsset = async (
  projectId: string,
  ratio: Exclude<AssetRatio, "4x3">,
) => {
  await deleteFile(`${projectId}.${ratio}.png`, ASSETS_LOCATION).catch(
    () => {},
  );
  await clearGeneratedAssets(projectId);
};

export const getProjectAssetSources = (
  projectId: string,
): Partial<Record<AssetRatio, string>> => {
  const sources: Partial<Record<AssetRatio, string>> = {};
  for (const ratio of Object.keys(ASSET_RATIOS) as AssetRatio[]) {
    const file = projectAssetPath(projectId, ratio);
    if (fs.existsSync(file)) sources[ratio] = file;
  }
  return sources;
};

export const pickClosestAsset = (
  sources: Partial<Record<AssetRatio, string>>,
  width: number,
  height: number,
): string | undefined => {
  const target = width > 0 && height > 0 ? width / height : 1;
  let best: { path: string; distance: number } | undefined;
  for (const [ratio, file] of Object.entries(sources)) {
    if (!file) continue;
    const distance = Math.abs(
      Math.log(target / ASSET_RATIOS[ratio as AssetRatio].aspect),
    );
    if (!best || distance < best.distance) best = { path: file, distance };
  }
  return best?.path;
};

export const getGeneratedAsset = async (
  projectId: string,
  ratio: AssetRatio,
): Promise<string | undefined> => {
  const sources = getProjectAssetSources(projectId);
  const { width, height } = ASSET_RATIOS[ratio];
  const source = pickClosestAsset(sources, width, height);
  if (!source) return undefined;

  const cached = generatedAssetPath(projectId, ratio);
  const newestSource = Math.max(
    ...Object.values(sources).map((f) => fs.statSync(f as string).mtimeMs),
  );
  if (fs.existsSync(cached) && fs.statSync(cached).mtimeMs > newestSource) {
    return cached;
  }

  const png = await sharp(source).resize({ width, height, fit: "cover" })
    .png().toBuffer();
  await storeBufferLocally(
    png,
    `${projectId}.${ratio}.png`,
    GENERATED_LOCATION,
  );
  return cached;
};

export const getSizedAsset = async (
  projectId: string,
  ratio: AssetRatio,
  width: number,
): Promise<string | undefined> => {
  let source = projectAssetPath(projectId, ratio);
  if (!fs.existsSync(source)) {
    const generated = await getGeneratedAsset(projectId, ratio);
    if (!generated) return undefined;
    source = generated;
  }

  const cached = sizedAssetPath(projectId, ratio, width);
  if (
    fs.existsSync(cached) &&
    fs.statSync(cached).mtimeMs > fs.statSync(source).mtimeMs
  ) {
    return cached;
  }

  const png = await sharp(source).resize({ width, withoutEnlargement: true })
    .png().toBuffer();
  await storeBufferLocally(
    png,
    `${projectId}.${ratio}.w${width}.png`,
    GENERATED_LOCATION,
  );
  return cached;
};

export const requireProjectOwner = async (event: H3Event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const project = (await db.select().from(schema.projects).where(
    eq(schema.projects.id, getRouterParam(event, "id") as string),
  ))[0];
  if (!project) {
    throw createError({ statusCode: 404, statusMessage: "Project not found." });
  }
  if (project.user !== username) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only the project's owner can manage its assets",
    });
  }
  return project;
};
