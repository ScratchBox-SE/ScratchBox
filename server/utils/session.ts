import jwt from "jsonwebtoken";
import type { H3Event } from "h3";

export const getOptionalUsername = (event: H3Event): string | undefined => {
  const token = getCookie(event, "SB_TOKEN");
  if (!token) return undefined;

  try {
    const decoded = jwt.verify(token, useRuntimeConfig().jwtSecret);
    if (typeof decoded === "string") return undefined;
    return decoded.username as string;
  } catch {
    return undefined;
  }
};

export const requireUsername = (event: H3Event): string => {
  const username = getOptionalUsername(event);
  if (!username) {
    throw createError({
      statusCode: 401,
      statusMessage: "Unauthorized",
    });
  }
  return username;
};
