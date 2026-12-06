import { sql } from "drizzle-orm";
import {
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").notNull().primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  lastUpdated: integer("last_updated", { mode: "timestamp" }).notNull(),
  private: integer("private", { mode: "boolean" }).notNull(),
  user: text("user").notNull(),
  fileType: text("file_type").default("sb3").notNull(),
});

export const projectLikes = sqliteTable("project_likes", {
  projectId: text("project_id").notNull().references(() => projects.id),
  user: text("user").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }),
}, (t) => [
  primaryKey({ columns: [t.projectId, t.user] }),
]);

export const projectTags = sqliteTable("project_tags", {
  projectId: text("project_id").notNull().references(() => projects.id),
  tag: text("tag").notNull(),
}, (t) => [
  primaryKey({ columns: [t.projectId, t.tag] }),
]);

export const projectComments = sqliteTable("project_comments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  originalId: integer("original_id").notNull(),
  projectId: text("project_id").notNull().references(() => projects.id),
  user: text("user").notNull(),
  content: text("body").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
  deleted: integer("deleted", { mode: "boolean" }).default(false).notNull(),
  parentId: integer("parent_id"),
});

export const unistoreData = sqliteTable("unistore_data", {
  revision: integer("revision").notNull(),
});

export const authTokens = sqliteTable("auth_tokens", {
  privateCode: text("private_code").notNull().primaryKey(),
  publicCode: text("public_code").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
  linkUser: text("link_user"),
});

export const users = sqliteTable("users", {
  username: text("username").notNull().primaryKey(),
  usernameKey: text("username_key").notNull().unique(),
  passwordHash: text("password_hash"), // optional ofc
  renamedAt: integer("renamed_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
});

export const usernameReservations = sqliteTable("username_reservations", {
  usernameKey: text("username_key").notNull().primaryKey(),
  user: text("user").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

export const authIdentities = sqliteTable("auth_identities", {
  provider: text("provider").notNull(), // "scratch" | "github" | "rotur"
  externalId: text("external_id").notNull(),
  user: text("user").notNull().references(() => users.username),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
}, (t) => [
  primaryKey({ columns: [t.provider, t.externalId] }),
]);

export const reports = sqliteTable("reports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(), // "project" | "comment"
  projectId: text("project_id").notNull().references(() => projects.id),
  commentId: integer("comment_id").references(() => projectComments.id),
  reporter: text("reporter").notNull(),
  reason: text("reason").notNull(),
  status: text("status").default("open").notNull(), // "open" | "resolved" | "dismissed"
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
  resolvedAt: integer("resolved_at", { mode: "timestamp" }),
  resolvedBy: text("resolved_by"),
});

export const projectEditLog = sqliteTable("project_edit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: text("project_id").notNull().references(() => projects.id),
  editedBy: text("edited_by").notNull(),
  reason: text("reason"),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
});

export const userRoles = sqliteTable("user_roles", {
  user: text("user").notNull(),
  role: text("role").notNull(),
  addedAt: integer("added_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),

  // optional fields for bans, but no reason they couldn't be used for other roles
  expiresAt: integer("expires_at", { mode: "timestamp" }),
  description: text("description"),
}, (t) => [
  primaryKey({ columns: [t.user, t.role] }),
]);

export const packageTasks = sqliteTable("package_tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: text("project_id").notNull().references(() => projects.id),
  status: text("status").notNull().default("pending"), // pending, completed, failed
  outputPath: text("output_path"),
});

export const packageToolkits = sqliteTable("package_toolkits", {
  platform: text("platform").notNull().primaryKey(),
  seRef: text("se_ref").notNull().default("main"), // e.g. "main" or a release tag
  seCommit: text("se_commit").notNull(),
  status: text("status").notNull().default("building"), // building, ready, failed
  error: text("error"),
  builtAt: integer("built_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
});

export const boxes = sqliteTable("boxes", {
  id: text("id").notNull().primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull(), // "public" | "private"
  owner: text("owner").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
});

// owner is not in `box_members` since they're already stored in `boxes` as `owner`
export const boxMembers = sqliteTable("box_members", {
  boxId: text("box_id").notNull().references(() => boxes.id),
  user: text("user").notNull(),
  role: text("role").notNull().default("member"), // "member" | "admin"
  addedAt: integer("added_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
}, (t) => [
  primaryKey({ columns: [t.boxId, t.user] }),
]);

export const boxInvites = sqliteTable("box_invites", {
  boxId: text("box_id").notNull().references(() => boxes.id),
  user: text("user").notNull(),
  invitedBy: text("invited_by").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
}, (t) => [
  primaryKey({ columns: [t.boxId, t.user] }),
]);

export const boxProjects = sqliteTable("box_projects", {
  boxId: text("box_id").notNull().references(() => boxes.id),
  projectId: text("project_id").notNull().references(() => projects.id),
  addedBy: text("added_by").notNull(),
  addedAt: integer("added_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
}, (t) => [
  primaryKey({ columns: [t.boxId, t.projectId] }),
]);

export const news = sqliteTable("news", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  content: text("content").notNull(),
  author: text("author"), // ScratchBox username
  hasImage: integer("has_image", { mode: "boolean" }).default(false).notNull(),
  source: text("source").notNull().default("manual"), // "manual" | "github"
  githubReleaseId: text("github_release_id").unique(),
  githubUrl: text("github_url"),
  githubAuthorId: text("github_author_id"),
  githubAuthorLogin: text("github_author_login"),
  githubAuthorUrl: text("github_author_url"),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`,
  ).notNull(),
});

export const newsTags = sqliteTable("news_tags", {
  newsId: integer("news_id").notNull().references(() => news.id),
  tag: text("tag").notNull(),
}, (t) => [
  primaryKey({ columns: [t.newsId, t.tag] }),
]);
