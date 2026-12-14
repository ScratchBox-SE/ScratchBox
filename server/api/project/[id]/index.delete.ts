import jwt, { JwtPayload } from "jsonwebtoken";
import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { and, eq, not } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const token = getCookie(event, "SB_TOKEN");

  if (!token) {
    throw createError({
      statusCode: 401,
      statusMessage: "Unauthorized",
    });
  }

  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, useRuntimeConfig().jwtSecret);
  } catch (e) {
    throw createError({
      statusCode: 401,
      statusMessage: "Unauthorized",
    });
  }

  const projectId = getRouterParam(event, "id") as string;
  const project = (await db.select().from(schema.projects).where(
    eq(schema.projects.id, projectId),
  ))[0];

  if (!project) {
    throw createError({ statusCode: 404, statusMessage: "Project not found" });
  }

  const username = (decoded as { username: string }).username;

  if (project.user != username) {
    const roles = await getActiveRoles(username);
    const isModerator = roles.includes("admin") ||
      roles.includes("moderator");
    if (!isModerator) {
      throw createError({
        statusCode: 401,
        statusMessage: "Unauthorized",
      });
    }
    await assertCanActOnTarget(roles, project.user);
  }

  await assertNotBanned(username);

  const failures: string[] = [];
  const stage = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      console.error(`Project delete (${projectId}): "${name}" failed:`, e);
      failures.push(name);
    }
  };

  await stage("bump unistore revision", async () => {
    await db.update(schema.unistoreData).set({
      revision: (await db.select().from(schema.unistoreData))[0]!.revision + 1,
    });
  });

  await stage(
    "delete project file",
    () => deleteFile(`${projectId}.${project.fileType}`, "/projects"),
  );
  await stage("delete likes", () =>
    db.delete(schema.projectLikes).where(
      eq(schema.projectLikes.projectId, projectId),
    ));
  await stage("delete tags", () =>
    db.delete(schema.projectTags).where(
      eq(schema.projectTags.projectId, projectId),
    ));
  await stage(
    "delete reports",
    () =>
      db.delete(schema.reports).where(eq(schema.reports.projectId, projectId)),
  );
  await stage("delete comments", () =>
    db.delete(schema.projectComments).where(
      eq(schema.projectComments.projectId, projectId),
    ));
  await stage("delete edit log", () =>
    db.delete(schema.projectEditLog).where(
      eq(schema.projectEditLog.projectId, projectId),
    ));
  await stage(
    "delete package tasks",
    () =>
      db.delete(schema.packageTasks).where(
        eq(schema.packageTasks.projectId, projectId),
      ),
  );
  await stage("delete box entries", () =>
    db.delete(schema.boxProjects).where(
      eq(schema.boxProjects.projectId, projectId),
    ));
  await stage(
    "delete project row",
    () => db.delete(schema.projects).where(eq(schema.projects.id, projectId)),
  );

  await stage("delete 16x9 asset", () => deleteProjectAsset(projectId, "16x9"));
  await stage("delete 1x1 asset", () => deleteProjectAsset(projectId, "1x1"));
  await stage("clear generated assets", () => clearGeneratedAssets(projectId));
  await stage("regenerate 3DS atlas", () => regenTex3DS());

  const dbStages = [
    "delete likes",
    "delete tags",
    "delete reports",
    "delete comments",
    "delete edit log",
    "delete package tasks",
    "delete box entries",
    "delete project row",
  ];
  if (failures.some((f) => dbStages.includes(f))) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to fully delete project",
    });
  }
});
