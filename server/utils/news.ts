import { and, eq, inArray, sql } from "drizzle-orm";
import type { H3Event } from "h3";
import { db } from "./drizzle";
import * as schema from "../database/schema";
import { findIdentity, httpError } from "./accounts";
import { NEWS_CONTENT_MAX, NEWS_TITLE_MAX } from "../../shared/news";

export const NEWS_TAG_MAX = 24;
export const NEWS_TAGS_MAX = 8;

export const parseNewsId = (event: H3Event) => {
  const id = Number(getRouterParam(event, "id"));
  if (!Number.isSafeInteger(id) || id < 1) {
    throw httpError(404, "News not found");
  }
  return id;
};

export const getNewsOrThrow = async (id: number) => {
  const item = (await db.select().from(schema.news).where(
    eq(schema.news.id, id),
  ))[0];
  if (!item) throw httpError(404, "News not found");
  return item;
};

export const normalizeTags = async (raw: unknown): Promise<string[]> => {
  if (!Array.isArray(raw) || raw.some((t) => typeof t !== "string")) {
    throw httpError(400, "Invalid tags");
  }

  const tags = new Map<string, string>();
  for (const entry of raw as string[]) {
    const tag = entry.replace(/\s+/g, " ").trim();
    if (!tag) continue;
    if (tag.length > NEWS_TAG_MAX) {
      throw httpError(400, `Tags can be at most ${NEWS_TAG_MAX} characters`);
    }
    if (/[,\u0000-\u001f\u007f]/.test(tag)) {
      throw httpError(400, "Tags can't contain commas");
    }
    if (!tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
  }
  if (tags.size > NEWS_TAGS_MAX) {
    throw httpError(400, `A post can have at most ${NEWS_TAGS_MAX} tags`);
  }

  if (tags.size) {
    const existing = await db.selectDistinct({ tag: schema.newsTags.tag })
      .from(schema.newsTags)
      .where(inArray(sql`lower(${schema.newsTags.tag})`, [...tags.keys()]));
    for (const { tag } of existing) {
      if (tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
    }
  }

  return [...tags.values()];
};

export const setNewsTags = (newsId: number, tags: string[]) => {
  db.transaction((tx) => {
    tx.delete(schema.newsTags).where(eq(schema.newsTags.newsId, newsId)).run();
    if (tags.length) {
      tx.insert(schema.newsTags).values(
        tags.map((tag) => ({ newsId, tag })),
      ).run();
    }
  });
};

export const addNewsTag = async (newsId: number, tag: string) => {
  const has = (await db.select().from(schema.newsTags).where(
    eq(schema.newsTags.newsId, newsId),
  )).some((row) => row.tag.toLowerCase() === tag.toLowerCase());
  if (!has) await db.insert(schema.newsTags).values({ newsId, tag });
};

export const removeNewsTag = async (newsId: number, tag: string) => {
  await db.delete(schema.newsTags).where(and(
    eq(schema.newsTags.newsId, newsId),
    sql`lower(${schema.newsTags.tag}) = ${tag.toLowerCase()}`,
  ));
};

export const loadTags = async (ids: number[]) => {
  const byId = new Map<number, string[]>();
  if (!ids.length) return byId;
  const rows = await db.select().from(schema.newsTags).where(
    inArray(schema.newsTags.newsId, ids),
  );
  for (const row of rows) {
    byId.set(row.newsId, [...(byId.get(row.newsId) ?? []), row.tag]);
  }
  for (const tags of byId.values()) tags.sort((a, b) => a.localeCompare(b));
  return byId;
};

export const deleteNews = async (id: number) => {
  db.transaction((tx) => {
    tx.delete(schema.newsTags).where(eq(schema.newsTags.newsId, id)).run();
    tx.delete(schema.news).where(eq(schema.news.id, id)).run();
  });
  await deleteFile(`${id}.webp`, "/news-images").catch(() => {});
};

export const readNewsBody = async (event: H3Event) => {
  const body = await readBody<
    { title?: unknown; content?: unknown; tags?: unknown }
  >(event).catch(() => null);

  if (
    typeof body?.title !== "string" || typeof body?.content !== "string" ||
    !body.title.trim() || !body.content.trim()
  ) {
    throw httpError(400, "A title and content are required");
  }
  if (body.title.length > NEWS_TITLE_MAX) {
    throw httpError(400, `Titles can be at most ${NEWS_TITLE_MAX} characters`);
  }
  if (body.content.length > NEWS_CONTENT_MAX) {
    throw httpError(
      400,
      `Content can be at most ${NEWS_CONTENT_MAX} characters`,
    );
  }
  return {
    title: body.title.trim(),
    content: body.content,
    tags: body.tags === undefined ? undefined : await normalizeTags(body.tags),
  };
};

const byline = async (item: typeof schema.news.$inferSelect) => {
  if (item.author) {
    return { name: item.author, url: `/user/${item.author}`, external: false };
  }
  if (item.githubAuthorId) {
    const linked = await findIdentity("github", item.githubAuthorId);
    if (linked) {
      return {
        name: linked.user,
        url: `/user/${linked.user}`,
        external: false,
      };
    }
  }
  if (item.githubAuthorLogin && item.githubAuthorUrl) {
    return {
      name: item.githubAuthorLogin,
      url: item.githubAuthorUrl,
      external: true,
    };
  }
  return null;
};

const summarize = (markdown: string) => {
  const plain = markdown.replace(/[#*_`>[\]]/g, "").replace(/\s+/g, " ").trim();
  return plain.length > 200 ? plain.slice(0, 200).trimEnd() + "…" : plain;
};

export const toNewsDto = async (
  item: typeof schema.news.$inferSelect,
  tags: string[],
  full = false,
) => ({
  id: item.id,
  title: item.title,
  tags,
  ...(full ? { content: item.content } : { summary: summarize(item.content) }),
  hasImage: item.hasImage,
  by: await byline(item),
  githubUrl: item.githubUrl,
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
});
