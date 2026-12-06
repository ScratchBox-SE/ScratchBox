import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import type { H3Event } from "h3";
import type { Provider } from "./accounts";

export type OAuthProvider = Exclude<Provider, "scratch">;

interface OAuthConfig {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  clientId?: string;
  clientSecret?: string;
  fetchProfile: (
    accessToken: string,
  ) => Promise<{ externalId: string; suggested?: string }>;
}

export const getOAuthConfig = (
  provider: string,
): (OAuthConfig & { provider: OAuthProvider }) | undefined => {
  const config = useRuntimeConfig();

  if (provider === "github") {
    return {
      provider,
      authorizeUrl: "https://github.com/login/oauth/authorize",
      tokenUrl: "https://github.com/login/oauth/access_token",
      scope: "",
      clientId: config.githubClientId,
      clientSecret: config.githubClientSecret,
      fetchProfile: async (accessToken) => {
        const data = await $fetch<{ id: number; login: string }>(
          "https://api.github.com/user",
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "User-Agent": "ScratchBox",
              Accept: "application/vnd.github+json",
            },
          },
        );
        return { externalId: String(data.id), suggested: data.login };
      },
    };
  }

  if (provider === "rotur") {
    return {
      provider,
      authorizeUrl: "https://api.rotur.dev/oauth/authorize",
      tokenUrl: "https://api.rotur.dev/oauth/token",
      scope: "profile",
      clientId: config.roturClientId,
      clientSecret: config.roturClientSecret,
      fetchProfile: async (accessToken) => {
        const data = await $fetch<{ sub: string | number; username?: string }>(
          "https://api.rotur.dev/oauth/userinfo",
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        return { externalId: String(data.sub), suggested: data.username };
      },
    };
  }

  return undefined;
};

export const enabledOAuthProviders = (): OAuthProvider[] =>
  (["github", "rotur"] as const).filter((p) => getOAuthConfig(p)?.clientId);

export const getPublicOrigin = (event: H3Event) => {
  const configured = useRuntimeConfig().publicUrl;
  if (configured) return configured.replace(/\/+$/, "");
  return getRequestURL(event, { xForwardedHost: true, xForwardedProto: true })
    .origin;
};

export const oauthRedirectUri = (event: H3Event, provider: OAuthProvider) =>
  `${getPublicOrigin(event)}/api/auth/oauth/${provider}/callback`;

const base64url = (buf: Buffer) => buf.toString("base64url");

export const newPkce = () => {
  const verifier = base64url(randomBytes(48));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
};

export const newState = () => base64url(randomBytes(24));

export const safeRedirect = (value: unknown) =>
  typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : "/";

export interface OAuthFlowState {
  provider: OAuthProvider;
  state: string;
  verifier: string;
  redirect: string;
  linkUser?: string;
}

const OAUTH_COOKIE = "SB_OAUTH";

const oauthCookieOptions = (event: H3Event) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/auth/oauth",
});

export const setOAuthFlow = (event: H3Event, flow: OAuthFlowState) => {
  setCookie(
    event,
    OAUTH_COOKIE,
    jwt.sign({ flow }, useRuntimeConfig().jwtSecret, { expiresIn: "10m" }),
    { ...oauthCookieOptions(event), maxAge: 600 },
  );
};

export const takeOAuthFlow = (event: H3Event): OAuthFlowState | undefined => {
  const token = getCookie(event, OAUTH_COOKIE);
  setCookie(event, OAUTH_COOKIE, "", {
    ...oauthCookieOptions(event),
    maxAge: 0,
  });
  if (!token) return undefined;
  try {
    const decoded = jwt.verify(token, useRuntimeConfig().jwtSecret);
    if (typeof decoded === "string") return undefined;
    return decoded.flow as OAuthFlowState;
  } catch {
    return undefined;
  }
};
