const EXPECTED_PROVIDER = "aradcloud";
const EXPECTED_BASE_URL = "https://llm.aradai.ir/v1";
const EXPECTED_MODEL = "arad/model-05368f43e1616e481e43b41cf053e8f3";

export function getAiProviderConfig(env = {}) {
  const provider = String(env.AI_PROVIDER || "").trim().toLowerCase();
  const baseUrl = String(env.AI_BASE_URL || "").trim().replace(/\/+$/, "");
  const model = String(env.AI_MODEL || "").trim();
  const apiKey = String(env.ARADCLOUD_API_KEY || "").trim();

  return {
    provider,
    baseUrl,
    model,
    apiKey,
    useWorkersAiBinding: false
  };
}

export function isAiProviderConfigured(config) {
  return Boolean(
    config &&
    config.provider === EXPECTED_PROVIDER &&
    config.baseUrl === EXPECTED_BASE_URL &&
    config.model === EXPECTED_MODEL &&
    config.apiKey
  );
}
