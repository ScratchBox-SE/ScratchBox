export default defineEventHandler((event) => {
  const pending = getPendingSignup(event);
  if (!pending) {
    throw httpError(404, "No signup in progress");
  }
  return { provider: pending.provider, suggested: pending.suggested ?? "" };
});
