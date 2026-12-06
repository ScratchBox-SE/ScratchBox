import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";
import {
  type GithubRelease,
  PRERELEASE_TAG,
  releaseToNews,
} from "../../../shared/news";

interface ReleasePayload {
  action?: string;
  release?: GithubRelease;
}

const validSignature = (secret: string, body: Buffer, header: string) => {
  const expected = Buffer.from(
    "sha256=" + createHmac("sha256", secret).update(body).digest("hex"),
  );
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

export default defineEventHandler(async (event) => {
  const secret = useRuntimeConfig().githubWebhookSecret;
  if (!secret) throw httpError(404, "Not found");

  const raw = await readRawBody(event, false);
  const signature = getRequestHeader(event, "x-hub-signature-256") ?? "";
  if (!raw || !validSignature(secret, raw, signature)) {
    throw httpError(401, "Invalid signature");
  }

  const type = getRequestHeader(event, "x-github-event");
  if (type === "ping") return { ok: true };
  if (type !== "release") return { ignored: type };

  let payload: ReleasePayload;
  try {
    payload = JSON.parse(raw.toString("utf8"));
  } catch {
    throw httpError(400, "Invalid payload");
  }

  const release = payload.release;
  if (!release?.id) throw httpError(400, "Invalid payload");
  const mapped = releaseToNews({ ...release, id: release.id });
  const { title, content } = mapped;
  const releaseId = mapped.githubReleaseId;

  const existing = (await db.select().from(schema.news).where(
    eq(schema.news.githubReleaseId, releaseId),
  ))[0];

  switch (payload.action) {
    case "deleted":
    case "unpublished":
      if (existing) await deleteNews(existing.id);
      return { ok: true };

    case "edited": {
      await db.update(schema.news).set({
        title,
        content,
        updatedAt: new Date(),
      })
        .where(eq(schema.news.githubReleaseId, releaseId));
      return { ok: true };
    }

    case "published":
    case "released":
    case "prereleased": {
      if (release.draft) return { ignored: "draft" };

      if (existing) {
        await db.update(schema.news).set({
          title,
          content,
          updatedAt: new Date(),
        }).where(eq(schema.news.id, existing.id));
        if (payload.action === "released") {
          await removeNewsTag(existing.id, PRERELEASE_TAG);
        } else if (payload.action === "prereleased") {
          await addNewsTag(existing.id, PRERELEASE_TAG);
        }
        return { ok: true };
      }

      const [created] = await db.insert(schema.news).values({
        title,
        content,
        source: "github",
        githubReleaseId: releaseId,
        githubUrl: mapped.githubUrl,
        githubAuthorId: mapped.githubAuthorId,
        githubAuthorLogin: mapped.githubAuthorLogin,
        githubAuthorUrl: mapped.githubAuthorUrl,
        createdAt: mapped.publishedAt,
        updatedAt: mapped.publishedAt,
      }).returning({ id: schema.news.id });

      setNewsTags(created.id, mapped.tags);
      return { ok: true };
    }
  }

  return { ignored: payload.action };
});
