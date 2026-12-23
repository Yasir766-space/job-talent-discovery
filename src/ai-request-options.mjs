// Provider-specific settings for the first, user-facing interview turn.
export function getOpeningAiOptions(config = {}) {
  const provider = String(config.provider || "").trim().toLowerCase();
  const model = String(config.model || "").trim();

  // GPT-OSS spends part of its completion budget on internal reasoning.
  // Low effort leaves enough budget for a short visible opening question.
  if (provider === "groq" && /^openai\/gpt-oss-(?:20b|120b)$/.test(model)) {
    return { reasoning_effort: "low" };
  }

  // GLM-4.7-Flash supports an explicit switch for direct text generation.
  if (provider === "cloudflare" && model === "@cf/zai-org/glm-4.7-flash") {
    return { chat_template_kwargs: { enable_thinking: false } };
  }

  return {};
}
