import test from "node:test";
import assert from "node:assert/strict";
import { getUnsupportedProviderParameter } from "../src/ai-provider-compat.mjs";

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
