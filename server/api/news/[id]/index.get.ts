export default defineEventHandler(async (event) => {
  const item = await getNewsOrThrow(parseNewsId(event));
  const tags = (await loadTags([item.id])).get(item.id) ?? [];
  return await toNewsDto(item, tags, true);
});
