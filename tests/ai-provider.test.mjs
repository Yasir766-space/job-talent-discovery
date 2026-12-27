import test from "node:test";
import assert from "node:assert/strict";
import { getAiProviderConfig, isAiProviderConfigured } from "../src/ai-provider.mjs";

const EXPECTED_MODEL = "arad/model-05368f43e1616e481e43b41cf053e8f3";
const EXPECTED_BASE_URL = "https://llm.aradai.ir/v1";
const validEnv = {
  AI_PROVIDER: "aradcloud",
  AI_BASE_URL: EXPECTED_BASE_URL,
  AI_MODEL: EXPECTED_MODEL,
  ARADCLOUD_API_KEY: "aradcloud-test-key"
};

test("only the exact AradCloud GPT-6.1 Sol configuration is accepted", () => {
  const config = getAiProviderConfig(validEnv);
  assert.equal(config.provider, "aradcloud");
  assert.equal(config.baseUrl, EXPECTED_BASE_URL);
  assert.equal(config.model, EXPECTED_MODEL);
  assert.equal(config.apiKey, "aradcloud-test-key");
  assert.equal(config.useWorkersAiBinding, false);
  assert.equal(isAiProviderConfigured(config), true);
});

test("a missing or different provider is rejected", () => {
  for (const provider of ["", "groq", "inferaft", "deepseek", "openrouter", "cloudflare", "custom"]) {
    const config = getAiProviderConfig({ ...validEnv, AI_PROVIDER: provider });
    assert.equal(isAiProviderConfigured(config), false, `provider ${provider || "(missing)"} must be rejected`);
  }
});

test("a different model is rejected even when AradCloud is configured", () => {
  for (const model of ["openai/gpt-oss-120b", "deepseek-v4.1-flash", "arad/model-5804d5e2b8f9fcda05ebf08818d79fd5", ""]) {
    const config = getAiProviderConfig({ ...validEnv, AI_MODEL: model });
    assert.equal(isAiProviderConfigured(config), false);
  }
});

test("a different endpoint is rejected even when AradCloud is configured", () => {
  for (const baseUrl of ["https://api.groq.com/openai/v1", "https://inferaft.com/v1", "https://openrouter.ai/api/v1", "http://llm.aradai.ir/v1", ""]) {
    const config = getAiProviderConfig({ ...validEnv, AI_BASE_URL: baseUrl });
    assert.equal(isAiProviderConfigured(config), false);
  }
});

test("AradCloud requires its dedicated secret and never reuses generic or legacy keys", () => {
  for (const env of [
    { ...validEnv, ARADCLOUD_API_KEY: "" },
    { ...validEnv, ARADCLOUD_API_KEY: undefined, AI_API_KEY: "generic-key" },
    { ...validEnv, ARADCLOUD_API_KEY: undefined, GROQ_API_KEY: "groq-key" },
    { ...validEnv, ARADCLOUD_API_KEY: undefined, INFERAFT_API_KEY: "inferaft-key" },
    { ...validEnv, ARADCLOUD_API_KEY: undefined, OPENROUTER_API_KEY: "openrouter-key" }
  ]) {
    const config = getAiProviderConfig(env);
    assert.equal(config.apiKey, "");
    assert.equal(isAiProviderConfigured(config), false);
  }
});

test("trailing slashes are normalized without permitting another endpoint", () => {
  const config = getAiProviderConfig({ ...validEnv, AI_BASE_URL: EXPECTED_BASE_URL + "///" });
  assert.equal(config.baseUrl, EXPECTED_BASE_URL);
  assert.equal(isAiProviderConfigured(config), true);
});
