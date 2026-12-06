import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq } from "drizzle-orm";
import * as schema from "../server/database/schema";
import { type GithubRelease, releaseToNews } from "../shared/news";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const limitAt = args.indexOf("--limit");
const limit = limitAt === -1 ? Infinity : Number(args[limitAt + 1]);
const repos = args.filter((a, i) =>
  !a.startsWith("--") && args[i - 1] !== "--limit"
);

if (!repos.length || !(limit > 0)) {
  console.error(
    "Usage: bun scripts/backfill-releases.ts <owner/repo>... [--dry-run] [--limit N]",
  );
  process.exit(1);
}
for (const repo of repos) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    console.error(`"${repo}" isn't in owner/repo form`);
    process.exit(1);
  }
}

const sqlite = new Database(process.env.DB_URL || "sqlite.db");
const db = drizzle(sqlite, { schema });

if (
  !sqlite.prepare(
    "select 1 from sqlite_master where type = 'table' and name = 'news_tags'",
  ).get()
) {
  console.error(
    "The news tables don't exist yet - start the updated app once so its migrations run, then try again.",
  );
  process.exit(1);
}

const fetchReleases = async (repo: string) => {
  const releases: (GithubRelease & { id: number })[] = [];

  for (let page = 1; releases.length < limit; page++) {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "ScratchBox-backfill",
          ...(process.env.GITHUB_TOKEN
            ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
            : {}),
        },
      },
    );
    if (!res.ok) {
      throw new Error(
        `GitHub returned ${res.status} for ${repo}${
          res.status === 403 || res.status === 429
            ? " (rate limited? set GITHUB_TOKEN)"
            : ""
        }`,
      );
    }
    const batch = await res.json() as (GithubRelease & { id: number })[];
    if (!batch.length) break;
    releases.push(...batch);
  }

  return releases.slice(0, limit);
};

let added = 0, existing = 0, skipped = 0;

for (const repo of repos) {
  console.log(`\n${repo}`);
  let releases;
  try {
    releases = await fetchReleases(repo);
  } catch (e) {
    console.error(`  ${(e as Error).message}`);
    process.exit(1);
  }

  for (const release of releases.reverse()) {
    if (release.draft) {
      skipped++;
      continue;
    }

    const mapped = releaseToNews(release);

    const already = db.select({ id: schema.news.id }).from(schema.news).where(
      eq(schema.news.githubReleaseId, mapped.githubReleaseId),
    ).get();
    if (already) {
      existing++;
      continue;
    }

    console.log(
      `  ${dryRun ? "would add" : "adding"}: ${mapped.title} [${
        mapped.tags.join(", ")
      }] ${mapped.publishedAt.toISOString().slice(0, 10)}`,
    );
    added++;
    if (dryRun) continue;

    db.transaction((tx) => {
      const created = tx.insert(schema.news).values({
        title: mapped.title,
        content: mapped.content,
        source: "github",
        githubReleaseId: mapped.githubReleaseId,
        githubUrl: mapped.githubUrl,
        githubAuthorId: mapped.githubAuthorId,
        githubAuthorLogin: mapped.githubAuthorLogin,
        githubAuthorUrl: mapped.githubAuthorUrl,
        createdAt: mapped.publishedAt,
        updatedAt: mapped.publishedAt,
      }).returning({ id: schema.news.id }).get();

      tx.insert(schema.newsTags).values(
        mapped.tags.map((tag) => ({ newsId: created.id, tag })),
      ).run();
    });
  }
}

console.log(
  `\n${
    dryRun ? "Would add" : "Added"
  } ${added}, ${existing} already in the feed, ${skipped} drafts skipped.`,
);
sqlite.close();
