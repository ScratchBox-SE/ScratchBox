import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);

  const body = await readBody<{ projectId?: unknown }>(event).catch(() => null);
  if (typeof body?.projectId !== "string") {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid body structure",
    });
  }

  const project = (await db.select({ user: schema.projects.user }).from(
    schema.projects,
  ).where(eq(schema.projects.id, body.projectId)).limit(1))[0];

  if (project?.user !== username) {
    assertBoxManager(await getBoxRole(box, username));
  }

  await db.delete(schema.boxProjects).where(
    and(
      eq(schema.boxProjects.boxId, box.id),
      eq(schema.boxProjects.projectId, body.projectId),
    ),
  );
});
