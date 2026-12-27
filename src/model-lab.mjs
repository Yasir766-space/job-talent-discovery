const REGISTRY_KEY = "jtd:model-lab:registry:v1";
const SECRET_NAMES = new Set(["GROQ_API_KEY", "INFERAFT_API_KEY", "OPENROUTER_API_KEY", "AI_API_KEY", "ARADCLOUD_API_KEY"]);

export function defaultModelRegistry(env = {}) {
  // Bootstrap once into KV with a known test default. Subsequent provider/model
  // changes come exclusively from the owner-managed registry, not Worker vars.
  const provider = "inferaft";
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
      model: defaults.model,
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
    if (!["groq", "inferaft", "openrouter", "custom", "cloudflare", "aradcloud"].includes(provider)) throw new Error("Unsupported provider: " + provider);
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

function modelConfigFromItem(item, env) {
  if (!item) throw new Error("The active Model Lab model is not in the registry.");
  const apiKey = item.secretName ? String(env[item.secretName] || "").trim() : "";
  const config = { provider: item.provider, baseUrl: item.baseUrl, model: item.model, apiKey };
  if (item.provider !== "cloudflare" && !apiKey) throw new Error("The Cloudflare secret " + item.secretName + " is not configured in the test Worker.");
  if (item.provider === "cloudflare" && !env.AI) throw new Error("The Workers AI binding is not available in the test Worker.");
  return config;
}

// The owner-selected active model is the shared test runtime default. Model
// changes are persisted in KV by Model Lab and take effect without redeploying
// or editing Cloudflare environment variables.
export async function resolveActiveModelConfig(env = {}) {
  if (!env.MODEL_CONFIG?.get) return null;
  const registry = await readModelRegistry(env);
  const item = registry?.models.find(model => model.id === registry.activeModelId);
  return modelConfigFromItem(item, env);
}

// An explicit AradCloud Worker configuration takes precedence over the legacy
// Model Lab KV selection. Other providers retain the existing KV behaviour.
export async function resolveRuntimeAiConfig(env = {}, workerConfig = {}) {
  if (String(env.AI_PROVIDER || "").trim().toLowerCase() === "aradcloud") return workerConfig;
  return (await resolveActiveModelConfig(env)) || workerConfig;
}

export async function resolveModelOverride(request, env, ownerEmail) {
  const modelId = String(request.headers.get("X-JTD-Model-Id") || "").trim();
  if (!modelId) return null;
  const allowlist = String(env.ADMIN_EMAILS || "").split(",").map(item => item.trim().toLowerCase()).filter(Boolean);
  // Per-browser overrides remain restricted to the verified owner session.
  if (!ownerEmail || !allowlist.includes(String(ownerEmail).trim().toLowerCase())) return null;
  const registry = await readModelRegistry(env);
  if (!registry) throw new Error("The test Worker KV binding MODEL_CONFIG is not connected.");
  const item = registry.models.find(model => model.id === modelId)
    || registry.models.find(model => model.id === registry.activeModelId);
  return modelConfigFromItem(item, env);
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


const MANAGED_SECRET_NAMES = new Set(["GROQ_API_KEY", "INFERAFT_API_KEY", "OPENROUTER_API_KEY", "AI_API_KEY", "ARADCLOUD_API_KEY"]);
const TEST_WORKER_NAME = "job-talent-discovery-admin-test";

function cloudflareSecretsConfig(env = {}) {
  const accountId = String(env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = String(env.CLOUDFLARE_API_TOKEN || "").trim();
  const workerName = String(env.CLOUDFLARE_WORKER_NAME || TEST_WORKER_NAME).trim();
  if (!/^[a-f0-9]{32}$/i.test(accountId)) throw new Error("Set CLOUDFLARE_ACCOUNT_ID to the 32-character Cloudflare account ID in the test Worker variables.");
  if (!apiToken) throw new Error("Set CLOUDFLARE_API_TOKEN as a secret in the test Worker first. It must have Workers Scripts Write permission.");
  if (workerName !== TEST_WORKER_NAME) throw new Error("Secret management is restricted to the JTD test Worker.");
  return {
    apiToken,
    url: "https://api.cloudflare.com/client/v4/accounts/" + accountId + "/workers/scripts/" + workerName + "/secrets"
  };
}

async function cloudflareSecretsRequest(env, method, body = null, fetchImpl = fetch) {
  const config = cloudflareSecretsConfig(env);
  const response = await fetchImpl(config.url, {
    method,
    headers: {
      Authorization: "Bearer " + config.apiToken,
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  let data = null;
  try { data = await response.json(); } catch { /* upstream response body is intentionally not exposed */ }
  if (!response.ok || data?.success !== true) {
    throw new Error("Cloudflare could not complete the secret operation (HTTP " + response.status + "). Check the account ID, test Worker name and Workers Scripts Write permission.");
  }
  return data.result;
}

export async function listCloudflareWorkerSecrets(env = {}, fetchImpl = fetch) {
  const result = await cloudflareSecretsRequest(env, "GET", null, fetchImpl);
  const names = Array.isArray(result) ? result.map(item => String(item?.name || "")) : [];
  return [...MANAGED_SECRET_NAMES].map(name => ({ name, configured: names.includes(name) }));
}

export async function putCloudflareWorkerSecret(env = {}, secretName, secretValue, fetchImpl = fetch) {
  const name = String(secretName || "").trim();
  const value = String(secretValue || "");
  if (!MANAGED_SECRET_NAMES.has(name)) throw new Error("This secret name is not allowed.");
  if (!value.trim() || value.length > 4096) throw new Error("Enter a valid API key (maximum 4096 characters).");
  await cloudflareSecretsRequest(env, "PUT", { name, text: value.trim(), type: "secret_text" }, fetchImpl);
  return { name, configured: true };
}

export async function modelSecretsHandler(request, env) {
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
  try {
    if (request.method === "GET") {
      const secrets = await listCloudflareWorkerSecrets(env);
      return new Response(JSON.stringify({ ok: true, secrets }), { status: 200, headers });
    }
    if (request.method === "PUT") {
      const raw = await request.text();
      if (raw.length > 8192) return new Response(JSON.stringify({ error: "Request is too large." }), { status: 413, headers });
      let body;
      try { body = JSON.parse(raw); } catch { return new Response(JSON.stringify({ error: "Invalid JSON request." }), { status: 400, headers }); }
      const saved = await putCloudflareWorkerSecret(env, body?.secretName, body?.secretValue);
      return new Response(JSON.stringify({ ok: true, secret: saved }), { status: 200, headers });
    }
    return new Response(JSON.stringify({ error: "Method not allowed." }), { status: 405, headers });
  } catch (error) {
    return new Response(JSON.stringify({ error: error?.message || "Secret manager request failed." }), { status: 400, headers });
  }
}
