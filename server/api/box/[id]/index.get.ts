import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { existsSync } from "node:fs";
import { and, asc, desc, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  const username = getOptionalUsername(event);
  const role = await getBoxRole(box, username);
  const manager = isBoxManager(role);

  const projects = await db.select({
    id: schema.projects.id,
    name: schema.projects.name,
    description: schema.projects.description,
    user: schema.projects.user,
    addedBy: schema.boxProjects.addedBy,
  }).from(schema.boxProjects).innerJoin(
    schema.projects,
    eq(schema.projects.id, schema.boxProjects.projectId),
  ).where(
    eq(schema.boxProjects.boxId, box.id),
  ).orderBy(desc(schema.boxProjects.addedAt));

  const members = await db.select({
    user: schema.boxMembers.user,
    role: schema.boxMembers.role,
  }).from(schema.boxMembers).where(eq(schema.boxMembers.boxId, box.id))
    .orderBy(asc(schema.boxMembers.addedAt));

  const invites = manager
    ? await db.select({
      user: schema.boxInvites.user,
      invitedBy: schema.boxInvites.invitedBy,
    }).from(schema.boxInvites).where(eq(schema.boxInvites.boxId, box.id))
    : undefined;

  const invited = username !== undefined && role === null &&
    (await db.select().from(schema.boxInvites).where(
        and(
          eq(schema.boxInvites.boxId, box.id),
          eq(schema.boxInvites.user, username),
        ),
      ).limit(1)).length > 0;

  return {
    id: box.id,
    name: box.name,
    description: box.description,
    type: box.type,
    owner: box.owner,
    createdAt: box.createdAt,
    role,
    customThumbnail: existsSync(
      getFileLocally(`${box.id}.png`, "/box-thumbnails"),
    ),
    invited,
    canAdd: username !== undefined && canAddToBox(role),
    projects,
    members,
    invites,
  };
});
