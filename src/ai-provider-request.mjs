import { measureUtf8Bytes } from "./ai-request-budget.mjs";

/**
 * Send a serialized provider request and retry HTTP 413 with progressively
 * compacted transient payloads. The caller owns provider I/O; tests can inject
 * a deterministic sender and exercise the complete retry sequence offline.
 */
export async function sendWithPayloadCompaction({
  requestBody,
  send,
  compactPayload,
  monitor = null,
  maxCompactions = 3
}) {
  if (!requestBody || typeof requestBody !== "object" || typeof send !== "function" ||
      typeof compactPayload !== "function") {
    throw new TypeError("A request body, sender, and compaction function are required.");
  }

  let body = JSON.stringify(requestBody);
  let response = await send(body, requestBody);
  let compactionLevel = 0;

  while (response?.status === 413 && compactionLevel < maxCompactions) {
    const compactedPayload = compactPayload(requestBody, compactionLevel + 1);
    if (!compactedPayload || typeof compactedPayload !== "object") break;

    const compactedBody = JSON.stringify(compactedPayload);
    const compactedBytes = measureUtf8Bytes(compactedBody);
    if (compactedBytes >= measureUtf8Bytes(body)) break;

    compactionLevel += 1;
    Object.assign(requestBody, compactedPayload);
    body = compactedBody;
    monitor?.mark("orchestrator_payload_compaction", "warning", {
      compaction_level: compactionLevel,
      request_bytes: compactedBytes,
      reason_code: "provider_http_413"
    });
    response = await send(body, requestBody);
  }

  return { response, requestBody, compactionLevel };
}
