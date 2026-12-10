import fs from "node:fs";

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, "id") as string;
  return {
    "16x9": fs.existsSync(projectAssetPath(projectId, "16x9")),
    "4x3": fs.existsSync(projectAssetPath(projectId, "4x3")),
    "1x1": fs.existsSync(projectAssetPath(projectId, "1x1")),
  };
});
