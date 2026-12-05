import { db } from "../../utils/drizzle";
import * as schema from "../../database/schema";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  if (!checkRateLimit(`box-create:${username}`, 5, 60 * 60_000)) {
    throw createError({
      statusCode: 429,
      statusMessage: "You're creating boxes too quickly",
    });
  }

  const body = await readBody<
    { name?: string; description?: string; type?: string }
  >(event).catch(() => null);

  const name = body?.name?.trim();
  const description = body?.description?.trim() ?? "";
  const type = body?.type;

  if (!name || name.length > MAX_BOX_NAME_LENGTH) {
    throw createError({
      statusCode: 400,
      statusMessage: `Box names must be 1-${MAX_BOX_NAME_LENGTH} characters`,
    });
  }
  if (description.length > MAX_BOX_DESCRIPTION_LENGTH) {
    throw createError({
      statusCode: 400,
      statusMessage:
        `Descriptions can be at most ${MAX_BOX_DESCRIPTION_LENGTH} characters`,
    });
  }
  if (!BOX_TYPES.includes(type as typeof BOX_TYPES[number])) {
    throw createError({
      statusCode: 400,
      statusMessage: "Box type must be public or private",
    });
  }
  assertNoBlockedWords({ "Box name": name, "Description": description });

  const id = generateBoxId();
  await db.insert(schema.boxes).values({
    id,
    name,
    description,
    type: type!,
    owner: username,
  });

  setResponseStatus(event, 201);
  return id;
});
