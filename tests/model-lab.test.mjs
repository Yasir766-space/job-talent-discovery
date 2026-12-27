import test from "node:test";
import assert from "node:assert/strict";
import { defaultModelRegistry, validateModelRegistry, readModelRegistry, saveModelRegistry, resolveActiveModelConfig, resolveRuntimeAiConfig, resolveModelOverride } from "../src/model-lab.mjs";

test("default model registry bootstraps Inferaft independently of stale Worker vars", () => {
  const registry = defaultModelRegistry({ AI_PROVIDER: "groq", AI_MODEL: "openai/gpt-oss-120b", GROQ_API_KEY: "do-not-return" });
  assert.equal(registry.activeModelId, "current");
  assert.equal(registry.models[0].provider, "inferaft");
  assert.equal(registry.models[0].model, "deepseek-v4.1-flash");
  assert.equal(registry.models[0].secretName, "INFERAFT_API_KEY");
  assert.equal(JSON.stringify(registry).includes("do-not-return"), false);
});

test("validates multiple model entries and active selection", () => {
  const registry = validateModelRegistry({
    version: 1,
    activeModelId: "groq-a",
    models: [
      { id: "groq-a", label: "Groq A", provider: "groq", baseUrl: "https://api.groq.com/openai/v1/", model: "openai/gpt-oss-120b", secretName: "GROQ_API_KEY" },
      { id: "deepseek-b", label: "DeepSeek B", provider: "inferaft", baseUrl: "https://inferaft.com/v1", model: "deepseek-v4.1-flash", secretName: "INFERAFT_API_KEY" }
    ]
  });
  assert.equal(registry.models.length, 2);
  assert.equal(registry.models[0].baseUrl, "https://api.groq.com/openai/v1");
});

test("rejects unsafe endpoints, duplicate ids and secret values", () => {
  const base = { version: 1, activeModelId: "m1", models: [{ id: "m1", label: "Model", provider: "groq", baseUrl: "https://api.groq.com", model: "model", secretName: "GROQ_API_KEY" }] };
  assert.throws(() => validateModelRegistry({ ...base, models: [{ ...base.models[0], baseUrl: "http://example.com" }] }), /HTTPS/);
  assert.throws(() => validateModelRegistry({ ...base, models: [{ ...base.models[0], secretName: "sk-secret-value" }] }), /secret reference/);
  assert.throws(() => validateModelRegistry({ ...base, models: [base.models[0], base.models[0]] }), /unique/);
});

test("persists the registry only through the Worker KV binding", async () => {
  let saved = null;
  const env = { MODEL_CONFIG: {
    async get(_key, type) { return type === "json" ? saved : JSON.stringify(saved); },
    async put(_key, value) { saved = JSON.parse(value); }
  }};
  const registry = { version: 1, activeModelId: "m1", models: [{ id: "m1", label: "Model", provider: "groq", baseUrl: "https://api.groq.com/openai/v1", model: "model", secretName: "GROQ_API_KEY" }] };
  await saveModelRegistry(env, registry);
  assert.deepEqual(await readModelRegistry(env), registry);
});


test("uses the owner-selected active KV model for every candidate interview without a request header", async () => {
  const env = {
    INFERAFT_API_KEY: "active-inferaft-key",
    MODEL_CONFIG: { async get() { return {
      version: 1, activeModelId: "deepseek-live",
      models: [{ id: "deepseek-live", label: "DeepSeek", provider: "inferaft",
        baseUrl: "https://inferaft.com/v1", model: "deepseek-v4.1-flash", secretName: "INFERAFT_API_KEY" }]
    }; } }
  };
  const config = await resolveActiveModelConfig(env);
  assert.equal(config.provider, "inferaft");
  assert.equal(config.model, "deepseek-v4.1-flash");
  assert.equal(config.apiKey, "active-inferaft-key");
});

test("falls back to the active registry model when an owner browser sends a removed model id", async () => {
  const request = new Request("https://test.example/api/interview", { headers: { "X-JTD-Model-Id": "removed-groq" } });
  const env = {
    ADMIN_EMAILS: "owner@example.com",
    INFERAFT_API_KEY: "inferaft-test-key",
    MODEL_CONFIG: {
      async get() {
        return {
          version: 1,
          activeModelId: "inferaft-active",
          models: [{
            id: "inferaft-active", label: "Inferaft DeepSeek", provider: "inferaft",
            baseUrl: "https://inferaft.com/v1", model: "deepseek-v4.1-flash",
            secretName: "INFERAFT_API_KEY"
          }]
        };
      }
    }
  };
  const config = await resolveModelOverride(request, env, "owner@example.com");
  assert.equal(config.provider, "inferaft");
  assert.equal(config.model, "deepseek-v4.1-flash");
  assert.equal(config.apiKey, "inferaft-test-key");
});

test("ignores stale model selection headers for non-owner candidate sessions", async () => {
  const request = new Request("https://test.example/api/interview", { headers: { "X-JTD-Model-Id": "groq-a" } });
  const env = { ADMIN_EMAILS: "owner@example.com", MODEL_CONFIG: { async get() { throw new Error("KV must not be read for non-owners"); } } };
  assert.equal(await resolveModelOverride(request, env, "candidate@example.com"), null);
  assert.equal(await resolveModelOverride(request, env, null), null);
});


test("writes an allowlisted provider key directly to the test Worker Secrets API without returning its value", async () => {
  const { putCloudflareWorkerSecret } = await import("../src/model-lab.mjs");
  let requestSeen;
  const env = { CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef", CLOUDFLARE_API_TOKEN: "worker-management-token" };
  const result = await putCloudflareWorkerSecret(env, "GROQ_API_KEY", "provider-secret-value", async (url, options) => {
    requestSeen = { url, options };
    return new Response(JSON.stringify({ success: true, result: { name: "GROQ_API_KEY", type: "secret_text" } }), { status: 200 });
  });
  assert.deepEqual(result, { name: "GROQ_API_KEY", configured: true });
  assert.equal(requestSeen.url, "https://api.cloudflare.com/client/v4/accounts/0123456789abcdef0123456789abcdef/workers/scripts/job-talent-discovery-admin-test/secrets");
  assert.equal(requestSeen.options.method, "PUT");
  assert.deepEqual(JSON.parse(requestSeen.options.body), { name: "GROQ_API_KEY", text: "provider-secret-value", type: "secret_text" });
  assert.equal(JSON.stringify(result).includes("provider-secret-value"), false);
});

test("secret manager rejects arbitrary secret names and missing Cloudflare bootstrap credentials", async () => {
  const { putCloudflareWorkerSecret } = await import("../src/model-lab.mjs");
  await assert.rejects(() => putCloudflareWorkerSecret({}, "CLOUDFLARE_API_TOKEN", "attempted-overwrite"), /not allowed/);
  await assert.rejects(() => putCloudflareWorkerSecret({}, "GROQ_API_KEY", "provider-key"), /CLOUDFLARE_ACCOUNT_ID/);
});

test("lists only configured managed secret names, never secret values", async () => {
  const { listCloudflareWorkerSecrets } = await import("../src/model-lab.mjs");
  const env = { CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef", CLOUDFLARE_API_TOKEN: "worker-management-token" };
  const result = await listCloudflareWorkerSecrets(env, async () => new Response(JSON.stringify({
    success: true, result: [{ name: "GROQ_API_KEY", type: "secret_text" }, { name: "SUPABASE_SECRET_KEY", type: "secret_text" }]
  }), { status: 200 }));
  assert.deepEqual(result.find(item => item.name === "GROQ_API_KEY"), { name: "GROQ_API_KEY", configured: true });
  assert.deepEqual(result.find(item => item.name === "INFERAFT_API_KEY"), { name: "INFERAFT_API_KEY", configured: false });
  assert.equal(JSON.stringify(result).includes("SUPABASE_SECRET_KEY"), false);
});


test("explicit AradCloud Worker configuration bypasses a stale active Model Lab KV model", async () => {
  const workerConfig = {
    provider: "aradcloud",
    baseUrl: "https://llm.aradai.ir/v1",
    model: "arad/model-05368f43e1616e481e43b41cf053e8f3",
    apiKey: "aradcloud-test-key"
  };
  const env = {
    AI_PROVIDER: "aradcloud",
    MODEL_CONFIG: { async get() { throw new Error("KV must not be read for direct AradCloud configuration"); } }
  };
  const config = await resolveRuntimeAiConfig(env, workerConfig);
  assert.equal(config, workerConfig);
  assert.equal(config.provider, "aradcloud");
});

test("other providers continue to use the active Model Lab KV model", async () => {
  const workerConfig = { provider: "groq", baseUrl: "https://api.groq.com/openai/v1", model: "fallback", apiKey: "fallback-key" };
  const env = {
    AI_PROVIDER: "groq",
    GROQ_API_KEY: "active-groq-key",
    MODEL_CONFIG: { async get() { return {
      version: 1, activeModelId: "model-lab-model",
      models: [{ id: "model-lab-model", label: "Model Lab", provider: "groq",
        baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b", secretName: "GROQ_API_KEY" }]
    }; } }
  };
  const config = await resolveRuntimeAiConfig(env, workerConfig);
  assert.equal(config.provider, "groq");
  assert.equal(config.model, "openai/gpt-oss-120b");
  assert.equal(config.apiKey, "active-groq-key");
});

test("AradCloud is an allowed Model Lab provider and its key is an allowed managed secret name", () => {
  const registry = validateModelRegistry({
    version: 1, activeModelId: "arad",
    models: [{ id: "arad", label: "AradCloud GPT-6.1 Sol Flex", provider: "aradcloud",
      baseUrl: "https://llm.aradai.ir/v1", model: "arad/model-05368f43e1616e481e43b41cf053e8f3",
      secretName: "ARADCLOUD_API_KEY" }]
  });
  assert.equal(registry.models[0].provider, "aradcloud");
});
