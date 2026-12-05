import { and, eq } from "drizzle-orm";
import { db } from "./drizzle";
import * as schema from "../database/schema";

export type Box = typeof schema.boxes.$inferSelect;
export type BoxRole = "owner" | "admin" | "member";

export const BOX_TYPES = ["public", "private"] as const;
export const MAX_BOX_NAME_LENGTH = 64;
export const MAX_BOX_DESCRIPTION_LENGTH = 2000;

export const generateBoxId = () => {
  const characters =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  for (let i = 0; i < 12; i++) {
    id += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return id;
};

export const getBoxOrThrow = async (id: string): Promise<Box> => {
  const box = (await db.select().from(schema.boxes).where(
    eq(schema.boxes.id, id),
  ).limit(1))[0];

  if (!box) {
    throw createError({ statusCode: 404, statusMessage: "Box not found" });
  }
  return box;
};

export const getBoxRole = async (
  box: Box,
  user: string | undefined,
): Promise<BoxRole | null> => {
  if (!user) return null;
  if (box.owner === user) return "owner";

  const member = (await db.select({ role: schema.boxMembers.role }).from(
    schema.boxMembers,
  ).where(
    and(eq(schema.boxMembers.boxId, box.id), eq(schema.boxMembers.user, user)),
  ).limit(1))[0];

  return (member?.role as BoxRole | undefined) ?? null;
};

export const isBoxManager = (role: BoxRole | null) =>
  role === "owner" || role === "admin";

export const canAddToBox = (role: BoxRole | null) => role !== null;

export const assertBoxManager = (role: BoxRole | null) => {
  if (!isBoxManager(role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only box admins can do that",
    });
  }
};

export const assertBoxOwner = (role: BoxRole | null) => {
  if (role !== "owner") {
    throw createError({
      statusCode: 403,
      statusMessage: "Only the box owner can do that",
    });
  }
};

export const readUserBody = async (event: Parameters<typeof readBody>[0]) => {
  const body = await readBody<{ user?: unknown }>(event).catch(() => null);
  if (!body || typeof body.user !== "string" || !body.user.trim()) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid body structure",
    });
  }
  return body.user.trim();
};

export const assertScratchUserExists = async (
  user: string,
): Promise<string> => {
  const data = await $fetch<{ username: string }>(
    `https://api.scratch.mit.edu/users/${encodeURIComponent(user)}`,
  ).catch(() => null);

  if (!data) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }
  return data.username;
};

export const assertTargetNotBanned = async (user: string) => {
  if (await getActiveBan(user)) {
    throw createError({
      statusCode: 400,
      statusMessage: "That user is banned",
    });
  }
};
