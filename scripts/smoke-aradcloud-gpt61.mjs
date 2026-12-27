const EXPECTED_MODEL = "arad/model-05368f43e1616e481e43b41cf053e8f3";
const BASE_URL = "https://llm.aradai.ir/v1";

const apiKey = String(process.env.ARADCLOUD_API_KEY || "").trim();
if (!apiKey) throw new Error("ARADCLOUD_API_KEY is required; no request was sent.");

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 45000);

try {
  const response = await fetch(BASE_URL + "/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: EXPECTED_MODEL,
      messages: [
        { role: "system", content: "Return exactly one valid JSON object. Do not use markdown." },
        { role: "user", content: "Return exactly this JSON object: {\\"ok\\":true,\\"provider\\":\\"aradcloud\\"}" }
      ],
      temperature: 0.1,
      max_tokens: 96
    }),
    signal: controller.signal
  });

  const raw = await response.text();
  let data = null;
  try { data = JSON.parse(raw); } catch { /* response shape is reported below */ }

  if (!response.ok) {
    const error = data?.error || data?.message || {};
    console.error(JSON.stringify({
      result: "provider_rejected_request",
      http_status: response.status,
      provider_error_code: error.code || data?.code || null,
      provider_error_parameter: error.param || error.parameter || data?.param || null,
      response_is_json: Boolean(data)
    }, null, 2));
    process.exitCode = 1;
  } else {
    const content = data?.choices?.[0]?.message?.content;
    let parsed = null;
    try {
      const cleaned = String(content || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      parsed = JSON.parse(cleaned);
    } catch { /* invalid model JSON is a failed smoke test */ }
    const success = Boolean(data && Array.isArray(data.choices) && parsed?.ok === true && parsed?.provider === "aradcloud");
    console.log(JSON.stringify({
      result: success ? "provider_and_model_response_valid" : "provider_reached_but_model_output_invalid",
      http_status: response.status,
      requested_model: EXPECTED_MODEL,
      returned_model: data?.model || null,
      response_id_present: Boolean(data?.id),
      choices_present: Array.isArray(data?.choices),
      assistant_content_present: typeof content === "string" && content.length > 0,
      json_output_valid: Boolean(parsed),
      expected_fields_valid: parsed?.ok === true && parsed?.provider === "aradcloud"
    }, null, 2));
    if (!success) process.exitCode = 1;
  }
} catch (error) {
  console.error(JSON.stringify({
    result: "provider_network_or_timeout_failure",
    error_type: error?.name || "UnknownError"
  }, null, 2));
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
}
