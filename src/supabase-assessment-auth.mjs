export function hasAssessmentSecret(env = {}) {
  return typeof env.SUPABASE_SECRET_KEY === "string" &&
    env.SUPABASE_SECRET_KEY.startsWith("sb_secret_");
}

export function createAssessmentDbHeaders(env = {}) {
  if (!hasAssessmentSecret(env)) return null;

  // The secret key is used only as the apikey header. Never attach the
  // candidate's bearer token to privileged assessment writes.
  return {
    apikey: env.SUPABASE_SECRET_KEY,
    "Content-Type": "application/json"
  };
}
