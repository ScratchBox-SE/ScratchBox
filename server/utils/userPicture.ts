import { eq } from "drizzle-orm";
import { db } from "./drizzle";
import * as schema from "../database/schema";

export const DEFAULT_AVATAR = "/default-avatar.svg";

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map<string, { url: string | null; at: number }>();

export const getUserPicture = async (username: string) => {
  const key = username.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.url;

  const identities = (await db.select().from(schema.authIdentities)
    .innerJoin(
      schema.users,
      eq(schema.users.username, schema.authIdentities.user),
    ).where(eq(schema.users.usernameKey, key))).map((r) => r.auth_identities);
  const identity = (provider: string) =>
    identities.find((i) => i.provider === provider);

  let url: string | null = null;
  const scratch = identity("scratch");
  const github = identity("github");
  const rotur = identity("rotur");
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
  } else if (github) {
    url = `https://avatars.githubusercontent.com/u/${
      encodeURIComponent(github.externalId)
    }?s=90`;
  } else if (rotur) {
    url = `https://avatars.rotur.dev/${encodeURIComponent(rotur.externalId)}`;
  }

  cache.set(key, { url, at: Date.now() });
  return url;
};
