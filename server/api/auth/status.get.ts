import { eq } from "drizzle-orm";
import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";
import {
  AUTH_TOKEN_VALIDITY_MS,
  findVerifyingComment,
} from "../../utils/scratchAuth";
import { completeProviderLogin } from "../../utils/accounts";

export default defineEventHandler(async (event) => {
  const privateCode = getQuery(event).privateCode as string;

  if (!privateCode) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing privateCode",
    });
  }

  const pending = (await db.select().from(schema.authTokens).where(
    eq(schema.authTokens.privateCode, privateCode),
  ))[0];

  if (!pending) {
    return { valid: false, expired: true };
  }

  if (Date.now() - pending.createdAt.getTime() > AUTH_TOKEN_VALIDITY_MS) {
    await db.delete(schema.authTokens).where(
      eq(schema.authTokens.privateCode, privateCode),
    );
    return { valid: false, expired: true };
  }

  if (pending.linkUser && getOptionalUsername(event) !== pending.linkUser) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const scratchUsername = await findVerifyingComment(pending.publicCode);

  if (!scratchUsername) {
    return { valid: false, expired: false };
  }

  await db.delete(schema.authTokens).where(
    eq(schema.authTokens.privateCode, privateCode),
  );

  const outcome = await completeProviderLogin(
    event,
    {
      provider: "scratch",
      externalId: scratchUsername.toLowerCase(),
      suggested: scratchUsername,
    },
    pending.linkUser,
  );

  if (outcome.status === "linked") {
    return { valid: true, linked: true };
  }

  if (outcome.status === "needs-signup") {
    return { valid: true, needsSignup: true, suggested: outcome.suggested };
  }

  const ban = await getActiveBan(outcome.username);

  return {
    valid: true,
    username: outcome.username,
    banned: !!ban,
    banReason: ban?.description ?? null,
    banExpiresAt: ban?.expiresAt ?? null,
  };
});
