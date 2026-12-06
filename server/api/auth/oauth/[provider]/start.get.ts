export default defineEventHandler(async (event) => {
  const config = getOAuthConfig(getRouterParam(event, "provider") ?? "");
  if (!config?.clientId) {
    throw httpError(404, "That login method isn't available");
  }

  const query = getQuery(event);
  const redirect = safeRedirect(query.redirect);
  const linkUser = query.link ? requireUsername(event) : undefined;

  const { verifier, challenge } = newPkce();
  const state = newState();

  setOAuthFlow(event, {
    provider: config.provider,
    state,
    verifier,
    redirect,
    linkUser,
  });

  const url = new URL(config.authorizeUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set(
    "redirect_uri",
    oauthRedirectUri(event, config.provider),
  );
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  if (config.scope) url.searchParams.set("scope", config.scope);

  return sendRedirect(event, url.toString(), 302);
});
