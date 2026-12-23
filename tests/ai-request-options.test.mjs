import test from "node:test";
import assert from "node:assert/strict";
import { getOpeningAiOptions } from "../src/ai-request-options.mjs";

test("Groq GPT-OSS opening turns use low reasoning effort", () => {
  assert.deepEqual(getOpeningAiOptions({
    provider: "groq",
    model: "openai/gpt-oss-120b"
  }), { reasoning_effort: "low" });
});

test("Cloudflare GLM opening turns disable internal thinking for direct user-facing text", () => {
  assert.deepEqual(getOpeningAiOptions({
    provider: "cloudflare",
    model: "@cf/zai-org/glm-4.7-flash"
  }), { chat_template_kwargs: { enable_thinking: false } });
});

test("other providers and models keep their native defaults", () => {
  assert.deepEqual(getOpeningAiOptions({
    provider: "groq",
    model: "llama-3.3-70b-versatile"
  }), {});
});
