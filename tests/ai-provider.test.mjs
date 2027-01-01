import test from "node:test";
import assert from "node:assert/strict";
import { getAiProviderConfig, isAiProviderConfigured } from "../src/ai-provider.mjs";

test("Cloudflare Workers AI binding is valid only for the Cloudflare provider", () => {
  const config = getAiProviderConfig({ AI: { run() {} } });
  assert.equal(config.provider, "cloudflare");
  assert.equal(isAiProviderConfigured(config, { AI: { run() {} } }), true);
});

test("Inferaft requires its own key even when a Cloudflare binding exists", () => {
  const env = {
    AI_PROVIDER: "inferaft",
    AI: { run() {} },
    AI_API_KEY: "key-for-another-provider"
  };
  const config = getAiProviderConfig(env);
  assert.equal(config.apiKey, "");
  assert.equal(isAiProviderConfigured(config, env), false);
});

test("Inferaft uses only INFERAFT_API_KEY", () => {
  const env = { AI_PROVIDER: "inferaft", INFERAFT_API_KEY: "inferaft-test-key" };
  const config = getAiProviderConfig(env);
  assert.equal(config.apiKey, "inferaft-test-key");
  assert.equal(config.baseUrl, "https://inferaft.com/v1");
  assert.equal(config.model, "arad/model-9a260147e98d468b43f64fe8ad8e65e1");
  assert.equal(isAiProviderConfigured(config, env), true);
});

test("Groq requires GROQ_API_KEY and does not reuse AI_API_KEY", () => {
  const env = { AI_PROVIDER: "groq", AI_API_KEY: "key-for-another-provider" };
  const config = getAiProviderConfig(env);
  assert.equal(config.apiKey, "");
  assert.equal(isAiProviderConfigured(config, env), false);
});

test("Groq is configured with its provider-specific key", () => {
  const env = { AI_PROVIDER: "groq", GROQ_API_KEY: "groq-test-key" };
  const config = getAiProviderConfig(env);
  assert.equal(config.apiKey, "groq-test-key");
  assert.equal(config.baseUrl, "https://api.groq.com/openai/v1");
  assert.equal(isAiProviderConfigured(config, env), true);
});

test("Custom OpenAI-compatible providers can use AI_API_KEY with explicit endpoint and model", () => {
  const env = {
    AI_PROVIDER: "custom",
    AI_BASE_URL: "https://api.example.com/v1",
    AI_MODEL: "provider/model",
    AI_API_KEY: "custom-provider-key"
  };
  const config = getAiProviderConfig(env);
  assert.equal(config.provider, "custom");
  assert.equal(config.apiKey, "custom-provider-key");
  assert.equal(isAiProviderConfigured(config, env), true);
});

test("custom providers with non-HTTPS endpoints are not reported ready", () => {
  const env = {
    AI_PROVIDER: "custom",
    AI_BASE_URL: "http://insecure.example/v1",
    AI_MODEL: "model",
    AI_API_KEY: "custom-key"
  };
  const config = getAiProviderConfig(env);
  assert.equal(isAiProviderConfigured(config, env), false);
});

test("OpenRouter uses its dedicated key and documented model default", () => {
  const env = { AI_PROVIDER: "openrouter", OPENROUTER_API_KEY: "openrouter-test-key" };
  const config = getAiProviderConfig(env);
  assert.equal(config.apiKey, "openrouter-test-key");
  assert.equal(config.baseUrl, "https://openrouter.ai/api/v1");
  assert.equal(config.model, "openai/gpt-oss-120b");
  assert.equal(isAiProviderConfigured(config, env), true);
});

test("OpenRouter does not reuse a generic key from another provider", () => {
  const env = { AI_PROVIDER: "openrouter", AI_API_KEY: "key-for-another-provider" };
  const config = getAiProviderConfig(env);
  assert.equal(config.apiKey, "");
  assert.equal(isAiProviderConfigured(config, env), false);
});


test("AradCloud DeepSeek V4.1 Flash uses its dedicated key and OpenAI-compatible endpoint", () => {
  const env = {
    AI_PROVIDER: "aradcloud",
    AI_BASE_URL: "https://llm.aradai.ir/v1",
    AI_MODEL: "arad/model-9a260147e98d468b43f64fe8ad8e65e1",
    ARADCLOUD_API_KEY: "aradcloud-test-key",
    AI_API_KEY: "must-not-be-reused"
  };
  const config = getAiProviderConfig(env);
  assert.equal(config.provider, "aradcloud");
  assert.equal(config.baseUrl, "https://llm.aradai.ir/v1");
  assert.equal(config.model, "arad/model-9a260147e98d468b43f64fe8ad8e65e1");
  assert.equal(config.apiKey, "aradcloud-test-key");
  assert.equal(isAiProviderConfigured(config, env), true);
});

test("AradCloud does not reuse AI_API_KEY when its dedicated secret is missing", () => {
  const env = {
    AI_PROVIDER: "aradcloud",
    AI_BASE_URL: "https://llm.aradai.ir/v1",
    AI_MODEL: "arad/model-9a260147e98d468b43f64fe8ad8e65e1",
    AI_API_KEY: "key-for-another-provider"
  };
  const config = getAiProviderConfig(env);
  assert.equal(config.apiKey, "");
  assert.equal(isAiProviderConfigured(config, env), false);
});
