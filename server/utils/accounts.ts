import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { and, eq, sql } from "drizzle-orm";
import type { H3Event } from "h3";
import { db } from "./drizzle";
import * as schema from "../database/schema";
import { assertNoBlockedWords } from "./blockedWords";
import { checkRateLimit } from "./rateLimit";

export type Provider = "scratch" | "github" | "rotur";
export const PROVIDERS: Provider[] = ["scratch", "github", "rotur"];

export const USERNAME_RE = /^[A-Za-z0-9_-]{3,20}$/;

const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "moderator",
  "mod",
  "scratchbox",
  "system",
  "support",
  "staff",
  "root",
  "null",
  "undefined",
]);

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const httpError = (statusCode: number, statusMessage: string) =>
  createError({ statusCode, statusMessage });

const scrypt = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(
      password,
      salt,
      64,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (err, key) => err ? reject(err) : resolve(key),
    )
  );

export const hashPassword = async (password: string) => {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
};

const DUMMY_SALT = randomBytes(16);

export const verifyPassword = async (
  password: string,
  stored: string | null | undefined,
) => {
  const [scheme, saltHex, hashHex] = (stored ?? "").split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) {
    await scrypt(password, DUMMY_SALT);
    return false;
  }
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

export const assertValidPassword = (password: unknown): string => {
  if (typeof password !== "string") {
    throw httpError(400, "Invalid password");
  }
  if (password.length < PASSWORD_MIN) {
    throw httpError(
      400,
      `Password must be at least ${PASSWORD_MIN} characters`,
    );
  }
  if (password.length > PASSWORD_MAX) {
    throw httpError(
      400,
      `Password must be at most ${PASSWORD_MAX} characters`,
    );
  }
  return password;
};

export const getUser = async (username: string) =>
  (await db.select().from(schema.users).where(
    eq(schema.users.usernameKey, username.toLowerCase()),
  ))[0];

export const findIdentity = async (provider: Provider, externalId: string) =>
  (await db.select().from(schema.authIdentities).where(
    and(
      eq(schema.authIdentities.provider, provider),
      eq(schema.authIdentities.externalId, externalId),
    ),
  ))[0];

export const getIdentities = (username: string) =>
  db.select().from(schema.authIdentities).where(
    eq(schema.authIdentities.user, username),
  );

const scratchUserExists = async (username: string) => {
  try {
    await $fetch(
      `https://api.scratch.mit.edu/users/${encodeURIComponent(username)}`,
    );
    return true;
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode === 404) return false;
    throw httpError(
      503,
      "Couldn't check whether that username is taken. Try again in a moment.",
    );
  }
};

export const assertUsernameAvailable = async (
  username: unknown,
  opts: { ownsScratchName?: boolean; forUser?: string } = {},
): Promise<string> => {
  if (typeof username !== "string" || !USERNAME_RE.test(username)) {
    throw httpError(
      400,
      "Usernames must be 3-20 characters: letters, numbers, _ and -",
    );
  }
  if (RESERVED_USERNAMES.has(username.toLowerCase())) {
    throw httpError(409, "That username is taken");
  }
  assertNoBlockedWords({ Username: username });
  if (await getUser(username)) {
    throw httpError(409, "That username is taken");
  }
  const held = (await db.select().from(schema.usernameReservations).where(
    eq(schema.usernameReservations.usernameKey, username.toLowerCase()),
  ))[0];
  if (held && held.expiresAt > new Date() && held.user !== opts.forUser) {
    throw httpError(409, "That username is taken");
  }
  if (!opts.ownsScratchName && await scratchUserExists(username)) {
    throw httpError(
      409,
      "That username belongs to a Scratch account. Log in with Scratch to use it, or pick another.",
    );
  }
  return username;
};

export const createUser = (
  username: string,
  opts: {
    passwordHash?: string;
    identity?: { provider: Provider; externalId: string };
  } = {},
) => {
  try {
    db.transaction((tx) => {
      tx.insert(schema.users).values({
        username,
        usernameKey: username.toLowerCase(),
        passwordHash: opts.passwordHash ?? null,
      }).run();
      if (opts.identity) {
        tx.insert(schema.authIdentities).values({
          ...opts.identity,
          user: username,
        }).run();
      }
    });
  } catch {
    throw httpError(409, "That username or login is already in use");
  }
};

export const RENAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export const nextRenameAt = (user: { renamedAt: Date | null }) =>
  user.renamedAt
    ? new Date(user.renamedAt.getTime() + RENAME_COOLDOWN_MS)
    : null;

export const renameUser = (oldName: string, newName: string) => {
  const caseOnly = oldName.toLowerCase() === newName.toLowerCase();

  db.transaction((tx) => {
    tx.run(sql`PRAGMA defer_foreign_keys = ON`);

    tx.update(schema.users).set({
      username: newName,
      usernameKey: newName.toLowerCase(),
      ...(caseOnly ? {} : { renamedAt: new Date() }),
    }).where(eq(schema.users.username, oldName)).run();

    tx.update(schema.authIdentities).set({ user: newName })
      .where(eq(schema.authIdentities.user, oldName)).run();

    tx.update(schema.projects).set({ user: newName }).where(
      eq(schema.projects.user, oldName),
    ).run();
    tx.update(schema.projectLikes).set({ user: newName }).where(
      eq(schema.projectLikes.user, oldName),
    ).run();
    tx.update(schema.projectComments).set({ user: newName }).where(
      eq(schema.projectComments.user, oldName),
    ).run();
    tx.update(schema.userRoles).set({ user: newName }).where(
      eq(schema.userRoles.user, oldName),
    ).run();
    tx.update(schema.boxes).set({ owner: newName }).where(
      eq(schema.boxes.owner, oldName),
    ).run();
    tx.update(schema.boxMembers).set({ user: newName }).where(
      eq(schema.boxMembers.user, oldName),
    ).run();
    tx.update(schema.boxInvites).set({ user: newName }).where(
      eq(schema.boxInvites.user, oldName),
    ).run();
    tx.update(schema.boxInvites).set({ invitedBy: newName }).where(
      eq(schema.boxInvites.invitedBy, oldName),
    ).run();
    tx.update(schema.boxProjects).set({ addedBy: newName }).where(
      eq(schema.boxProjects.addedBy, oldName),
    ).run();
    tx.update(schema.reports).set({ reporter: newName }).where(
      eq(schema.reports.reporter, oldName),
    ).run();
    tx.update(schema.reports).set({ resolvedBy: newName }).where(
      eq(schema.reports.resolvedBy, oldName),
    ).run();
    tx.update(schema.projectEditLog).set({ editedBy: newName }).where(
      eq(schema.projectEditLog.editedBy, oldName),
    ).run();
    tx.update(schema.news).set({ author: newName }).where(
      eq(schema.news.author, oldName),
    ).run();
    tx.update(schema.usernameReservations).set({ user: newName }).where(
      eq(schema.usernameReservations.user, oldName),
    ).run();

    if (!caseOnly) {
      tx.insert(schema.usernameReservations).values({
        usernameKey: oldName.toLowerCase(),
        user: newName,
        expiresAt: new Date(Date.now() + RENAME_COOLDOWN_MS),
      }).onConflictDoUpdate({
        target: schema.usernameReservations.usernameKey,
        set: {
          user: newName,
          expiresAt: new Date(Date.now() + RENAME_COOLDOWN_MS),
        },
      }).run();
    }
  });
};

export const linkIdentity = async (
  username: string,
  provider: Provider,
  externalId: string,
) => {
  const existing = await findIdentity(provider, externalId);
  if (existing) {
    throw httpError(
      409,
      existing.user === username
        ? "That login is already linked to your account"
        : "That login is already linked to a different ScratchBox account",
    );
  }
  const mine = (await getIdentities(username)).find((i) =>
    i.provider === provider
  );
  if (mine) {
    throw httpError(
      409,
      "You already have a login linked for that service. Unlink it first.",
    );
  }
  try {
    await db.insert(schema.authIdentities).values({
      provider,
      externalId,
      user: username,
    });
  } catch {
    throw httpError(409, "That login is already linked to an account");
  }
};

const cookieOptions = (event: H3Event) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  domain: process.env.NODE_ENV === "production"
    ? getRequestURL(event).hostname
    : undefined,
});

export const startSession = (event: H3Event, username: string) => {
  setCookie(
    event,
    "SB_TOKEN",
    jwt.sign({ username }, useRuntimeConfig().jwtSecret, { expiresIn: "14d" }),
    { ...cookieOptions(event), maxAge: 1209600 }, // 14 days
  );
};

export interface PendingSignup {
  provider: Provider;
  externalId: string;
  suggested?: string;
}

const SIGNUP_COOKIE = "SB_SIGNUP";

export const setPendingSignup = (event: H3Event, pending: PendingSignup) => {
  setCookie(
    event,
    SIGNUP_COOKIE,
    jwt.sign({ signup: pending }, useRuntimeConfig().jwtSecret, {
      expiresIn: "15m",
    }),
    { ...cookieOptions(event), maxAge: 900 },
  );
};

export const getPendingSignup = (event: H3Event): PendingSignup | undefined => {
  const token = getCookie(event, SIGNUP_COOKIE);
  if (!token) return undefined;
  try {
    const decoded = jwt.verify(token, useRuntimeConfig().jwtSecret);
    if (typeof decoded === "string") return undefined;
    return decoded.signup as PendingSignup;
  } catch {
    return undefined;
  }
};

export const clearPendingSignup = (event: H3Event) => {
  setCookie(event, SIGNUP_COOKIE, "", { ...cookieOptions(event), maxAge: 0 });
};

export type LoginOutcome =
  | { status: "logged-in"; username: string }
  | { status: "linked" }
  | { status: "needs-signup"; suggested?: string };

export const completeProviderLogin = async (
  event: H3Event,
  identity: { provider: Provider; externalId: string; suggested?: string },
  linkUser?: string | null,
): Promise<LoginOutcome> => {
  const existing = await findIdentity(identity.provider, identity.externalId);

  if (linkUser) {
    await linkIdentity(linkUser, identity.provider, identity.externalId);
    return { status: "linked" };
  }

  if (existing) {
    startSession(event, existing.user);
    return { status: "logged-in", username: existing.user };
  }

  setPendingSignup(event, {
    provider: identity.provider,
    externalId: identity.externalId,
    suggested: identity.suggested,
  });
  return { status: "needs-signup", suggested: identity.suggested };
};

export const assertLoginRateLimit = (key: string, max = 10) => {
  if (!checkRateLimit(`login:${key}`, max, 15 * 60 * 1000)) {
    throw httpError(429, "Too many attempts. Try again in a few minutes.");
  }
};
