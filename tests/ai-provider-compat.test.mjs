import test from "node:test";
import assert from "node:assert/strict";
import { getUnsupportedProviderParameter, createCompatibilityRetry } from "../src/ai-provider-compat.mjs";

test("identifies an explicitly named unsupported AradCloud parameter", () => {
  assert.deepEqual(
    getUnsupportedProviderParameter({ error: { code: "unsupported_parameters", param: "temperature" } }),
    { code: "unsupported_parameters", parameter: "temperature" }
  );
});

test("extracts an allowlisted parameter from a provider error message", () => {
  assert.deepEqual(
    getUnsupportedProviderParameter({ error: { message: "Unsupported parameter: response_format" } }),
    { code: "unsupported_parameters", parameter: "response_format" }
  );
});

test("does not infer a parameter from unrelated provider errors", () => {
  assert.equal(getUnsupportedProviderParameter({ error: { code: "invalid_api_key", message: "Unsupported parameter: temperature" } }), null);
  assert.equal(getUnsupportedProviderParameter({ error: { code: "unsupported_parameters", param: "messages" } }), null);
  assert.equal(getUnsupportedProviderParameter({ error: { code: "unsupported_parameters", param: "Authorization" } }), null);
  assert.equal(getUnsupportedProviderParameter({ error: { code: "unsupported_parameters" } }), null);
});


test("retries sequentially by removing only the explicitly rejected optional parameter", () => {
  const first = createCompatibilityRetry({
    payload: { model: "model-x", messages: [], temperature: 0.2, response_format: { type: "json_object" } },
    providerError: { error: { code: "unsupported_parameters", param: "temperature" } },
    attempt: 0,
    maxAttempts: 3
  });
  assert.equal(first.parameter, "temperature");
  assert.equal(first.attempt, 1);
  assert.equal(first.payload.model, "model-x");
  assert.deepEqual(first.payload.messages, []);
  const second = createCompatibilityRetry({
    payload: first.payload,
    providerError: { error: { code: "unsupported_parameters", param: "response_format" } },
    attempt: first.attempt,
    maxAttempts: 3
  });
  assert.equal(second.parameter, "response_format");
  assert.equal(second.attempt, 2);
  assert.equal(second.payload.model, "model-x");
  assert.deepEqual(second.payload.messages, []);
});

test("does not remove required fields, unknown parameters, or exceed retry limit", () => {
  const payload = { model: "model-x", messages: [] };
  assert.equal(createCompatibilityRetry({
    payload, providerError: { error: { code: "unsupported_parameters", param: "messages" } }
  }), null);
  assert.equal(createCompatibilityRetry({
    payload, providerError: { error: { code: "unsupported_parameters", param: "model" } }
  }), null);
  assert.equal(createCompatibilityRetry({
    payload: { ...payload, temperature: 0.2 },
    providerError: { error: { code: "unsupported_parameters", param: "temperature" } },
    attempt: 3, maxAttempts: 3
  }), null);
  assert.equal(createCompatibilityRetry({
    payload: { ...payload, temperature: 0.2 },
    providerError: { error: { code: "unsupported_parameters" } }
  }), null);
});
