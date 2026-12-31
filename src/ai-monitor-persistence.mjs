import { createAssessmentDbHeaders } from "./supabase-assessment-auth.mjs";

const CHECKPOINT_FIELDS = new Set([
  "provider", "model", "http_status", "reason_code", "answer_status", "score", "confidence",
  "history_messages", "history_chars", "memory_chars", "prompt_tokens", "completion_tokens",
  "total_tokens", "response_chars", "action", "concern_type", "memory_status",
  "reply_source", "saved", "provider_error_code", "provider_error_type",
  "provider_error_parameter", "failure_stage", "fallback_action", "question_provenance",
  "clarification_attempts", "moved_to_next_focus", "attempt", "removed_parameter",
  "evaluator_invoked", "evaluator_completed", "validation_status",
  "question_grounding_status", "cache_hit", "skipped_reason", "content_type",
  "finish_reason", "retry_attempt"
]);

const SUMMARY_FIELDS = new Set([
  "answer_status", "score", "confidence", "action", "concern_type",
  "consistency_status", "evidence_status", "memory_status"
]);

function pickDiagnosticFields(source, allowlist) {
  const output = {};
  for (const key of allowlist) {
    if (!Object.prototype.hasOwnProperty.call(source || {}, key)) continue;
    const value = source[key];
    if (typeof value === "string") output[key] = value.slice(0, 120);
    else if (typeof value === "number" && Number.isFinite(value)) output[key] = value;
    else if (typeof value === "boolean" || value === null) output[key] = value;
  }
  return output;
}

/**
 * Central telemetry deliberately stores only bounded operational diagnostics.
 * It excludes candidate text, role/country context, session/user identifiers,
 * provider bodies, free-form summaries, and all credentials.
 */
export function createCentralMonitorPayload(report, workerVersion = null) {
  if (!report || report.schema_version !== 1 || report.environment !== "test") return null;
  if (!["failed", "recovered"].includes(report.outcome)) return null;
  if (typeof report.trace_id !== "string" || !report.trace_id || report.trace_id.length > 120) return null;

  const checkpoints = (Array.isArray(report.checkpoints) ? report.checkpoints : [])
    .slice(0, 40)
    .filter(step => step && typeof step.name === "string")
    .map(step => ({
      name: step.name.slice(0, 60),
      status: ["started", "passed", "failed", "skipped", "warning"].includes(step.status) ? step.status : "warning",
      ...(typeof step.at === "string" ? { at: step.at.slice(0, 40) } : {}),
      ...(Number.isFinite(step.elapsed_ms) ? { elapsed_ms: Math.max(0, step.elapsed_ms) } : {}),
      ...pickDiagnosticFields(step, CHECKPOINT_FIELDS)
    }));

  return {
    trace_id: report.trace_id,
    environment: "test",
    outcome: report.outcome,
    ai_outcome: ["ai_success", "ai_failed_recovered", "ai_failed"].includes(report.ai_outcome)
      ? report.ai_outcome : "ai_failed",
    started_at: typeof report.started_at === "string" ? report.started_at : null,
    completed_at: typeof report.completed_at === "string" ? report.completed_at : null,
    total_duration_ms: Number.isFinite(report.total_duration_ms)
      ? Math.max(0, Math.min(report.total_duration_ms, 600000)) : null,
    worker_version: typeof workerVersion === "string" ? workerVersion.slice(0, 80) : null,
    report: {
      schema_version: 1,
      trace_id: report.trace_id,
      checkpoints,
      summary: pickDiagnosticFields(report.summary, SUMMARY_FIELDS),
      privacy: {
        raw_prompts_logged: false,
        raw_answers_logged: false,
        provider_body_logged: false,
        chain_of_thought_logged: false
      }
    }
  };
}

export async function persistAiMonitorReport({
  report,
  env = {},
  fetchImpl = fetch,
  workerVersion = null
} = {}) {
  const payload = createCentralMonitorPayload(report, workerVersion);
  if (!payload) return { saved: false, reason_code: "report_not_eligible" };

  const supabaseUrl = typeof env.SUPABASE_URL === "string" ? env.SUPABASE_URL.replace(/\/$/, "") : "";
  const headers = createAssessmentDbHeaders(env);
  if (!supabaseUrl || !headers) return { saved: false, reason_code: "telemetry_storage_not_configured" };

  try {
    const response = await fetchImpl(
      supabaseUrl + "/rest/v1/jtd_ai_monitor_reports?on_conflict=trace_id",
      {
        method: "POST",
        headers: {
          ...headers,
          Prefer: "resolution=ignore-duplicates,return=minimal"
        },
        body: JSON.stringify(payload)
      }
    );
    if (!response.ok) {
      return { saved: false, reason_code: "telemetry_storage_rejected", http_status: response.status };
    }
    return { saved: true };
  } catch {
    return { saved: false, reason_code: "telemetry_storage_unavailable" };
  }
}
