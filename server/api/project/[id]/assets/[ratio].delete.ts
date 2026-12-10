export default defineEventHandler(async (event) => {
  const project = await requireProjectOwner(event);
  const ratio = parseAssetRatio(getRouterParam(event, "ratio"));
  if (ratio === "4x3") {
    throw createError({
      statusCode: 400,
      statusMessage:
        "The 4:3 asset is the project's thumbnail and can only be replaced",
    });
  }
  await deleteProjectAsset(project.id, ratio);
});
