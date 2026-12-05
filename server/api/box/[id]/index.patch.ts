import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  const role = await getBoxRole(box, username);
  assertBoxManager(role);

  const body = await readBody<
    { name?: string; description?: string; type?: string }
  >(event).catch(() => null);

  const type = body?.type ?? box.type;
  if (!BOX_TYPES.includes(type as typeof BOX_TYPES[number])) {
    throw createError({
      statusCode: 400,
      statusMessage: "Box type must be public or private",
    });
  }
  if (type !== box.type) assertBoxOwner(role);

  const name = body?.name?.trim() ?? box.name;
  const description = body?.description?.trim() ?? box.description;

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

  const changedText: Record<string, string> = {};
  if (name !== box.name) changedText["Box name"] = name;
  if (description !== box.description) changedText["Description"] = description;
  assertNoBlockedWords(changedText);

  await db.update(schema.boxes).set({ name, description, type }).where(
    eq(schema.boxes.id, box.id),
  );
});
