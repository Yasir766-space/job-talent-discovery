export function getAiProviderConfig(env = {}) {
  const provider = String(env.AI_PROVIDER || "cloudflare").trim().toLowerCase();
  const defaults = provider === "cloudflare"
    ? {
        baseUrl: "https://api.cloudflare.com/client/v4/accounts/2688452dd3289edbaabe05bb4716a6b9/ai/v1",
        model: "@cf/zai-org/glm-4.7-flash"
      }
    : provider === "groq"
      ? { baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b" }
      : provider === "inferaft"
        ? { baseUrl: "https://inferaft.com/v1", model: "arad/model-9a260147e98d468b43f64fe8ad8e65e1" }
        : provider === "openrouter"
          ? { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-oss-120b" }
          : provider === "aradcloud"
            ? { baseUrl: "https://llm.aradai.ir/v1", model: "arad/model-9a260147e98d468b43f64fe8ad8e65e1" }
            : {};

  let baseUrl = String(env.AI_BASE_URL || defaults.baseUrl || "").trim();
  while (baseUrl.endsWith("/")) baseUrl = baseUrl.slice(0, -1);

  // Provider-specific credentials must never be silently reused across providers.
  const providerKey = provider === "inferaft"
    ? env.INFERAFT_API_KEY
    : provider === "groq"
      ? env.GROQ_API_KEY
      : provider === "openrouter"
        ? env.OPENROUTER_API_KEY
        : provider === "aradcloud"
          ? env.ARADCLOUD_API_KEY
          : env.AI_API_KEY;
  const apiKey = String(providerKey || "").trim();
  const model = String(env.AI_MODEL || defaults.model || "").trim();

  return {
    provider,
    baseUrl,
    apiKey,
    model,
    useWorkersAiBinding: provider === "cloudflare" && Boolean(env.AI)
  };
}

export function isAiProviderConfigured(config, env = {}) {
  if (!config || !config.provider || !config.model) return false;
  if (config.provider === "cloudflare" && Boolean(env.AI)) return true;
  return Boolean(config.apiKey && typeof config.baseUrl === "string" && config.baseUrl.startsWith("https://"));
}
