const UNSUPPORTED_PARAMETER_ALLOWLIST = new Set([
  "temperature",
  "top_p",
  "max_tokens",
  "max_completion_tokens",
  "response_format",
  "frequency_penalty",
  "presence_penalty",
  "stop",
  "seed"
]);

export function getUnsupportedProviderParameter(payload) {
  const error = payload && typeof payload === "object"
    ? (payload.error && typeof payload.error === "object" ? payload.error : payload)
    : {};
  const code = typeof error.code === "string" ? error.code.slice(0, 80) : "";
  const rawParameter = typeof error.param === "string" ? error.param : "";
  const message = typeof error.message === "string" ? error.message.slice(0, 500) : "";
  const normalizedCode = code.toLowerCase();
  const indicatesUnsupported = normalizedCode === "unsupported_parameters"
    || ((!normalizedCode || normalizedCode === "invalid_request_error")
      && /unsupported\s+(?:request\s+)?parameter/i.test(message));
  if (!indicatesUnsupported) return null;

  let parameter = rawParameter;
  if (!parameter) {
    const match = message.match(/unsupported\s+(?:request\s+)?parameter\s*[:'"]?\s*([a-z][a-z0-9_]*)/i)
      || message.match(/parameter\s+['"]([a-z][a-z0-9_]*)['"]/i);
    parameter = match?.[1] || "";
  }
  if (!UNSUPPORTED_PARAMETER_ALLOWLIST.has(parameter)) return null;
  return { code: code || "unsupported_parameters", parameter };
}


/**
 * Return a new request payload with one explicitly rejected optional parameter
 * removed. Required request fields are never allowlisted; retries are bounded.
 */
export function createCompatibilityRetry({ payload, providerError, attempt = 0, maxAttempts = 3 } = {}) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  if (!Number.isInteger(attempt) || !Number.isInteger(maxAttempts) || attempt < 0 || maxAttempts < 1 || attempt >= maxAttempts) return null;
  const unsupported = getUnsupportedProviderParameter(providerError);
  if (!unsupported || !Object.prototype.hasOwnProperty.call(payload, unsupported.parameter)) return null;
  const nextPayload = { ...payload };
  delete nextPayload[unsupported.parameter];
  return {
    payload: nextPayload,
    parameter: unsupported.parameter,
    code: unsupported.code,
    attempt: attempt + 1
  };
}
