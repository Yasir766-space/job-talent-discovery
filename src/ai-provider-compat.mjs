const UNSUPPORTED_PARAMETER_ALLOWLIST = new Set([
  "temperature",
  "top_p",
  "max_tokens",
  "max_completion_tokens",
  "response_format",
  "frequency_penalty",
  "presence_penalty",
  "reasoning_effort",
  "thinking",
  "stop",
  "seed"
]);

function getProviderErrorObject(payload) {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    return payload.error && typeof payload.error === "object" ? payload.error : payload;
  }
  return typeof payload === "string" ? { message: payload } : {};
}

function safeIdentifier(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_.-]{1,80}$/.test(value) ? value : null;
}

export function extractSafeProviderError(payload) {
  const error = getProviderErrorObject(payload);
  const rawMessage = typeof error.message === "string" ? error.message : "";
  const message = rawMessage
    .replace(/[\r\n\t]+/g, " ")
    .replace(/Bearer\s+[A-Za-z0-9._~+\/-]+=*/gi, "Bearer [redacted]")
    .replace(/(?:sk|key|token)[-_][A-Za-z0-9_-]{8,}/gi, "[redacted]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/https?:\/\/[^\s]+/gi, "[redacted-url]")
    .replace(/(["'])(?:\\.|(?!\1)[^\\])*?\1/g, "[redacted]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return {
    code: safeIdentifier(error.code),
    type: safeIdentifier(error.type),
    parameter: safeIdentifier(error.param),
    message: message || null
  };
}

export function getUnsupportedProviderParameter(payload) {
  const error = getProviderErrorObject(payload);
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
    // AradCloud may describe an unsupported option as part of a rejected
    // endpoint/settings combination instead of saying "unsupported parameter".
    // Extract only a single parenthesized identifier; the allowlist below still
    // prevents removal of required or unknown request fields.
    const combinationMatch = normalizedCode === "unsupported_parameters"
      ? message.match(/combination\s+of\s+settings\s*\(\s*([a-z][a-z0-9_]*)\s*\)/i)
      : null;
    const match = combinationMatch
      || message.match(/unsupported\s+(?:request\s+)?parameter\s*[:'"]?\s*([a-z][a-z0-9_]*)/i)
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
