export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertNotBanned(username);

  const box = await getBoxOrThrow(getRouterParam(event, "id") as string);
  assertBoxManager(await getBoxRole(box, username));

  await deleteFile(`${box.id}.png`, "/box-thumbnails").catch(() => {});
});
