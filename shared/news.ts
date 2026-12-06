export const NEWS_TITLE_MAX = 120;
export const NEWS_CONTENT_MAX = 20000;

export const UPDATE_TAG = "Update";
export const PRERELEASE_TAG = "Pre-Release";

export interface GithubRelease {
  id?: number;
  name?: string | null;
  tag_name?: string;
  body?: string | null;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  published_at?: string | null;
  author?: { id?: number; login?: string } | null;
}

export const releaseToNews = (release: GithubRelease & { id: number }) => {
  const login = release.author?.login ?? null;
  const publishedAt = release.published_at
    ? new Date(release.published_at)
    : new Date();

  return {
    title: (release.name?.trim() || release.tag_name || "New release")
      .slice(0, NEWS_TITLE_MAX),
    content: (release.body ?? "").slice(0, NEWS_CONTENT_MAX),
    githubReleaseId: String(release.id),
    githubUrl: release.html_url?.startsWith("https://github.com/")
      ? release.html_url
      : null,
    githubAuthorId: release.author?.id ? String(release.author.id) : null,
    githubAuthorLogin: login,
    githubAuthorUrl: login
      ? `https://github.com/${encodeURIComponent(login)}`
      : null,
    publishedAt,
    tags: release.prerelease ? [UPDATE_TAG, PRERELEASE_TAG] : [UPDATE_TAG],
  };
};
