export default defineEventHandler(async (event) => {
  const config = getOAuthConfig(getRouterParam(event, "provider") ?? "");
  const flow = takeOAuthFlow(event);
  const query = getQuery(event);

  const fail = (message: string, linking = false) =>
    sendRedirect(
      event,
      `${linking ? "/settings" : "/login"}?error=${
        encodeURIComponent(message)
      }`,
      302,
    );

  if (
    !config?.clientId || !flow || flow.provider !== config.provider ||
    typeof query.state !== "string" || query.state !== flow.state
  ) {
    return fail("Login expired or was invalid. Please try again.");
  }

  const linking = !!flow.linkUser;

  if (typeof query.code !== "string") {
    return fail("Login was cancelled.", linking);
  }

  if (flow.linkUser && getOptionalUsername(event) !== flow.linkUser) {
    return fail("You were logged out while linking. Please try again.");
  }

  try {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code: query.code,
      redirect_uri: oauthRedirectUri(event, config.provider),
      client_id: config.clientId,
      code_verifier: flow.verifier,
    });
    if (config.clientSecret) body.set("client_secret", config.clientSecret);

    const token = await $fetch<{ access_token?: string }>(config.tokenUrl, {
      method: "POST",
      body,
      headers: { Accept: "application/json" },
    });
    if (!token.access_token) throw new Error("no access token");

    const profile = await config.fetchProfile(token.access_token);

    const outcome = await completeProviderLogin(
      event,
      { provider: config.provider, ...profile },
      flow.linkUser,
    );

    if (outcome.status === "linked") {
      return sendRedirect(event, `/settings?linked=${config.provider}`, 302);
    }
    if (outcome.status === "needs-signup") {
      return sendRedirect(
        event,
        `/signup?redirect=${encodeURIComponent(flow.redirect)}`,
        302,
      );
    }
    return sendRedirect(event, flow.redirect, 302);
  } catch (e) {
    const message = (e as { statusMessage?: string }).statusMessage;
    return fail(
      message ?? "Something went wrong logging in. Please try again.",
      linking,
    );
  }
});
