import { db } from "../../../utils/drizzle";
import * as schema from "../../../database/schema";
import { eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);

  if (box.owner !== username) await assertCanModerate(username);

  db.transaction((tx) => {
    tx.delete(schema.boxProjects).where(eq(schema.boxProjects.boxId, box.id))
      .run();
    tx.delete(schema.boxMembers).where(eq(schema.boxMembers.boxId, box.id))
      .run();
    tx.delete(schema.boxInvites).where(eq(schema.boxInvites.boxId, box.id))
      .run();
    tx.delete(schema.boxes).where(eq(schema.boxes.id, box.id)).run();
  });

  await deleteFile(`${box.id}.png`, "/box-thumbnails").catch(() => {});
});
