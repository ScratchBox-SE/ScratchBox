import { createReadStream } from "fs";
import fs from "fs/promises";
import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { asc, eq } from "drizzle-orm";

const exists = (filePath: string) =>
  fs.access(filePath, fs.constants.F_OK).then(() => true, () => false);

export default defineEventHandler(async (event) => {
  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);

  let filePath = getFileLocally(`${box.id}.png`, "/box-thumbnails");

  if (!(await exists(filePath))) {
    const projects = await db.select({ id: schema.projects.id }).from(
      schema.boxProjects,
    ).innerJoin(
      schema.projects,
      eq(schema.projects.id, schema.boxProjects.projectId),
    ).where(
      eq(schema.boxProjects.boxId, box.id),
    ).orderBy(asc(schema.boxProjects.addedAt));

    let found: string | undefined;
    for (const project of projects) {
      const candidate = getFileLocally(`${project.id}.png`, "/thumbnails");
      if (await exists(candidate)) {
        found = candidate;
        break;
      }
    }

    if (!found) {
      throw createError({
        statusCode: 404,
        statusMessage: "Thumbnail not found.",
      });
    }
    filePath = found;
  }

  setHeader(event, "Content-Type", "image/png");
  setHeader(event, "Cache-Control", "no-cache");

  return sendStream(event, createReadStream(filePath));
});
