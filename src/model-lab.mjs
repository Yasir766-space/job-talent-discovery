const REGISTRY_KEY = "jtd:model-lab:registry:v1";
const SECRET_NAMES = new Set(["GROQ_API_KEY", "INFERAFT_API_KEY", "OPENROUTER_API_KEY", "AI_API_KEY"]);

export function defaultModelRegistry(env = {}) {
  const provider = String(env.AI_PROVIDER || "cloudflare").trim().toLowerCase();
  const defaults = provider === "groq"
    ? { baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b", secretName: "GROQ_API_KEY" }
    : provider === "inferaft"
      ? { baseUrl: "https://inferaft.com/v1", model: "deepseek-v4.1-flash", secretName: "INFERAFT_API_KEY" }
      : provider === "openrouter"
        ? { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-oss-120b", secretName: "OPENROUTER_API_KEY" }
        : { baseUrl: "https://api.cloudflare.com/client/v4/accounts/2688452dd3289edbaabe05bb4716a6b9/ai/v1", model: "@cf/zai-org/glm-4.7-flash", secretName: "" };
  return {
    version: 1,
    activeModelId: "current",
    models: [{
      id: "current",
      label: "Current test model",
      provider,
      baseUrl: defaults.baseUrl,
      model: String(env.AI_MODEL || defaults.model),
      secretName: defaults.secretName
    }]
  };
}

export function validateModelRegistry(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value.models) || value.models.length < 1 || value.models.length > 30) {
    throw new Error("Registry must contain between 1 and 30 models.");
  }
  const ids = new Set();
  const models = value.models.map(item => {
    const id = String(item?.id || "").trim();
    const label = String(item?.label || id).trim();
    const provider = String(item?.provider || "").trim().toLowerCase();
    const baseUrl = String(item?.baseUrl || "").trim().replace(/\/+$/, "");
    const model = String(item?.model || "").trim();
    const secretName = String(item?.secretName || "").trim();
    if (!/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(id) || ids.has(id)) throw new Error("Each model needs a unique, simple id.");
    if (!label || label.length > 80 || !model || model.length > 160) throw new Error("Model label or model name is invalid.");
    if (!["groq", "inferaft", "openrouter", "custom", "cloudflare"].includes(provider)) throw new Error("Unsupported provider: " + provider);
    if (provider !== "cloudflare" && (!baseUrl.startsWith("https://") || baseUrl.length > 300)) throw new Error("Every external provider must use a valid HTTPS base URL.");
    if (provider === "cloudflare" && !baseUrl.startsWith("https://")) throw new Error("Cloudflare AI endpoint must use HTTPS.");
    if (secretName && !SECRET_NAMES.has(secretName)) throw new Error("Unsupported secret reference. Use a configured provider secret name, never a secret value.");
    if (provider !== "cloudflare" && !secretName) throw new Error("Choose the Cloudflare secret name that contains this provider's API key.");
    ids.add(id);
    return { id, label, provider, baseUrl, model, secretName };
  });
  const activeModelId = String(value.activeModelId || "").trim();
  if (!ids.has(activeModelId)) throw new Error("The active model id must match one of the configured models.");
  return { version: 1, activeModelId, models };
}

export async function readModelRegistry(env = {}) {
  if (!env.MODEL_CONFIG?.get) return null;
  const stored = await env.MODEL_CONFIG.get(REGISTRY_KEY, "json");
  if (!stored) return defaultModelRegistry(env);
  return validateModelRegistry(stored);
}

export async function saveModelRegistry(env = {}, value) {
  if (!env.MODEL_CONFIG?.put) throw new Error("The test Worker KV binding MODEL_CONFIG is not connected.");
  const registry = validateModelRegistry(value);
  await env.MODEL_CONFIG.put(REGISTRY_KEY, JSON.stringify(registry));
  return registry;
}

export async function resolveModelOverride(request, env, ownerEmail) {
  const modelId = String(request.headers.get("X-JTD-Model-Id") || "").trim();
  if (!modelId) return null;
  const allowlist = String(env.ADMIN_EMAILS || "").split(",").map(item => item.trim().toLowerCase()).filter(Boolean);
  // A browser may retain a previously selected model id after an owner signs out
  // or a different candidate signs in on the same device. Ignore that stale
  // header for non-owners so it cannot break candidate interviews or select a model.
  if (!ownerEmail || !allowlist.includes(String(ownerEmail).trim().toLowerCase())) return null;
  const registry = await readModelRegistry(env);
  if (!registry) throw new Error("The test Worker KV binding MODEL_CONFIG is not connected.");
  const item = registry.models.find(model => model.id === modelId);
  if (!item) throw new Error("The selected Model Lab model is not in the registry.");
  const apiKey = item.secretName ? String(env[item.secretName] || "").trim() : "";
  const config = { provider: item.provider, baseUrl: item.baseUrl, model: item.model, apiKey };
  if (item.provider !== "cloudflare" && !apiKey) throw new Error("The Cloudflare secret " + item.secretName + " is not configured in the test Worker.");
  if (item.provider === "cloudflare" && !env.AI) throw new Error("The Workers AI binding is not available in the test Worker.");
  return config;
}

export async function modelLabHandler(request, env) {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  const allowlist = String(env.ADMIN_EMAILS || "").split(",").map(item => item.trim().toLowerCase()).filter(Boolean);
  if (!allowlist.length) return new Response(JSON.stringify({ error: "Owner access is not configured for this test environment." }), { status: 503, headers });
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return new Response(JSON.stringify({ error: "Owner sign-in is required." }), { status: 401, headers });
  const identityResponse = await fetch(env.SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token }
  });
  if (!identityResponse.ok) return new Response(JSON.stringify({ error: "The signed-in account could not be verified." }), { status: 401, headers });
  const identity = await identityResponse.json();
  const email = String(identity?.email || "").trim().toLowerCase();
  if (!email || !allowlist.includes(email)) return new Response(JSON.stringify({ error: "This account is not authorised for Model Lab." }), { status: 403, headers });
  if (!env.MODEL_CONFIG?.get || !env.MODEL_CONFIG?.put) {
    return new Response(JSON.stringify({ error: "Model Lab is implemented, but the test Worker KV binding MODEL_CONFIG must be connected before it can save or load models." }), { status: 503, headers });
  }
  try {
    if (request.method === "GET") {
      const registry = await readModelRegistry(env);
      const models = registry.models.map(item => ({
        ...item,
        keyConfigured: item.provider === "cloudflare" ? Boolean(env.AI) : Boolean(item.secretName && env[item.secretName])
      }));
      return new Response(JSON.stringify({ ok: true, registry: { ...registry, models } }), { status: 200, headers });
    }
    if (request.method === "PUT") {
      const body = await request.json();
      const registry = await saveModelRegistry(env, body);
      return new Response(JSON.stringify({ ok: true, registry }), { status: 200, headers });
    }
    return new Response(JSON.stringify({ error: "Method not allowed." }), { status: 405, headers });
  } catch (error) {
    return new Response(JSON.stringify({ error: error?.message || "Model Lab request failed." }), { status: 400, headers });
  }
}
