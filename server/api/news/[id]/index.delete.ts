export default defineEventHandler(async (event) => {
  const username = requireUsername(event);
  await assertCanModerate(username);

  const item = await getNewsOrThrow(parseNewsId(event));

  await deleteNews(item.id);
});
