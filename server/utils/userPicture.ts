import { and, eq } from "drizzle-orm";
import { db } from "./drizzle";
import * as schema from "../database/schema";

export const DEFAULT_AVATAR = "/default-avatar.svg";

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map<string, { url: string | null; at: number }>();

export const getUserPicture = async (username: string) => {
  const key = username.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.url;

  const scratch = (await db.select().from(schema.authIdentities).innerJoin(
    schema.users,
    eq(schema.users.username, schema.authIdentities.user),
  ).where(and(
    eq(schema.users.usernameKey, key),
    eq(schema.authIdentities.provider, "scratch"),
  )))[0]?.auth_identities;

  let url: string | null = null;
  if (scratch) {
    try {
      const data = await $fetch<
        { profile: { images: Record<string, string> } }
      >(
        `https://api.scratch.mit.edu/users/${
          encodeURIComponent(scratch.externalId)
        }`,
      );
      url = data.profile.images["90x90"] ?? null;
    } catch {
      return null;
    }
  }

  cache.set(key, { url, at: Date.now() });
  return url;
};
