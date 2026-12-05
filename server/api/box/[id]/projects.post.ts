import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  const role = await getBoxRole(box, username);

  const body = await readBody<{ projectId?: unknown }>(event).catch(() => null);
  if (typeof body?.projectId !== "string") {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid body structure",
    });
  }

  const project = (await db.select().from(schema.projects).where(
    eq(schema.projects.id, body.projectId),
  ).limit(1))[0];

  if (!project) {
    throw createError({ statusCode: 404, statusMessage: "Project not found" });
  }
  if (project.user !== username) {
    throw createError({
      statusCode: 403,
      statusMessage: "You can only add your own projects to a box",
    });
  }
  if (!canAddToBox(role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "You need to be a member of this box to add projects",
    });
  }
  try {
    await db.insert(schema.boxProjects).values({
      boxId: box.id,
      projectId: project.id,
      addedBy: username,
    });
  } catch (error) {
    if (
      (error as Error).message.includes("SQLITE_CONSTRAINT_PRIMARYKEY") ||
      (error as Error).message.includes("UNIQUE constraint failed")
    ) {
      throw createError({
        statusCode: 409,
        statusMessage: "Project is already in this box",
      });
    }
    throw error;
  }

  setResponseStatus(event, 201);
});
