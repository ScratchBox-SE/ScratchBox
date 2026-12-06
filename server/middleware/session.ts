import jwt from "jsonwebtoken";

export default defineEventHandler(async (event) => {
  if (!event.path.startsWith("/api/")) return;

  const token = getCookie(event, "SB_TOKEN");
  if (!token) return;

  const secret = useRuntimeConfig().jwtSecret;
  let decoded: jwt.JwtPayload;
  try {
    const result = jwt.verify(token, secret);
    if (typeof result === "string" || typeof result.username !== "string") {
      return;
    }
    decoded = result;
  } catch {
    return;
  }

  const user = await getUser(decoded.username);

  const cookies = (event.node.req.headers.cookie ?? "")
    .split(/;\s*/)
    .filter((c) => c && !c.startsWith("SB_TOKEN="));

  if (user) {
    if (user.username === decoded.username) return;
    const { username: _old, ...rest } = decoded;
    cookies.push(
      `SB_TOKEN=${jwt.sign({ ...rest, username: user.username }, secret)}`,
    );
  }

  event.node.req.headers.cookie = cookies.join("; ");
});
