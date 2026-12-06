export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, "name") ?? "";
  return { url: await getUserPicture(name) };
});
