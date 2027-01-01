const SAFE_CHECKPOINT_FIELDS = new Set([
  "provider", "model", "http_status", "reason_code", "answer_status", "score", "confidence",
  "history_messages", "history_chars", "memory_chars", "prompt_tokens", "completion_tokens", "total_tokens", "response_chars",
  "action", "concern_type", "applicable_dimensions", "memory_status", "reply_source", "saved",
  "job_role", "work_country", "research_engine", "query_category", "source_count",
  "source_domains", "source_titles", "source_urls", "source_quality", "problem_ids",
  "problem_count", "frequency_basis", "ranking_status", "validation_status",
  "question_grounding_status", "cache_hit", "skipped_reason",
  "provider_error_code", "provider_error_type", "provider_error_parameter", "provider_error_message", "failure_stage", "fallback_action",
  "question_provenance", "provider_response_id",
  "clarification_attempts", "moved_to_next_focus", "attempt", "removed_parameter", "evaluator_invoked", "evaluator_completed",
  "response_chars", "content_type", "has_reasoning_content", "finish_reason", "retry_attempt"
]);
const SAFE_SUMMARY_FIELDS = new Set([
  "answer_status", "score", "confidence", "action", "concern_type", "reason_summary",
  "consistency_status", "evidence_status", "memory_status", "job_research_status",
  "research_source_count", "research_problem_count", "research_validation_status", "scoring_audit_status"
]);
const ALLOWED_STATUSES = new Set(["started", "passed", "failed", "skipped", "warning"]);
const RESEARCH_CHECKPOINTS = new Set([
  "job_profile_resolved", "job_research_started", "job_research_completed",
  "sources_retrieved", "source_quality_assessed", "problem_candidates_extracted",
  "problem_frequency_estimated", "problem_ranked", "question_grounded_in_problem",
  "knowledge_validation_completed", "research_skipped"
]);

function safeSourceUrl(value) {
  if (typeof value !== "string" || value.length > 1000) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    url.search = "";
    url.hash = "";
    return url.toString().slice(0, 300);
  } catch {
    return null;
  }
}

function pickSafe(source, allowlist) {
  const output = {};
  for (const key of allowlist) {
    if (!Object.prototype.hasOwnProperty.call(source || {}, key)) continue;
    const value = source[key];
    if (key === "source_urls" && Array.isArray(value) && value.length <= 8) {
      output[key] = value.map(safeSourceUrl).filter(Boolean);
    } else if (typeof value === "string") output[key] = value.slice(0, 240);
    else if (typeof value === "number" && Number.isFinite(value)) output[key] = value;
    else if (typeof value === "boolean" || value === null) output[key] = value;
    else if (Array.isArray(value) && value.length <= 8 && value.every(item => typeof item === "string")) {
      output[key] = value.map(item => item.slice(0, 120));
    }
  }
  return output;
}

export function createAiMonitor({ now = () => Date.now(), idFactory, onSnapshot } = {}) {
  const startedMs = now();
  const startedAt = new Date(startedMs).toISOString();
  const checkpoints = [];
  const traceId = typeof idFactory === "function"
    ? idFactory()
    : (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "trace-" + startedMs);
  return {
    id: traceId,
    mark(name, status = "passed", details = {}) {
      const checkpointName = String(name).slice(0, 60);
      checkpoints.push({
        name: checkpointName,
        status: ALLOWED_STATUSES.has(status) ? status : "warning",
        at: new Date(now()).toISOString(),
        elapsed_ms: Math.max(0, now() - startedMs),
        ...pickSafe(details, SAFE_CHECKPOINT_FIELDS)
      });
    },
    markResearch(name, status = "warning", details = {}) {
      if (!RESEARCH_CHECKPOINTS.has(name)) {
        this.mark("research_monitor_validation", "failed", { reason_code: "unknown_research_checkpoint" });
        return;
      }
      this.mark(name, status, details);
    },
    snapshot(outcome, summary = {}) {
      const completedMs = now();
      const report = {
        schema_version: 1,
        trace_id: traceId,
        environment: "test",
        started_at: startedAt,
        completed_at: new Date(completedMs).toISOString(),
        total_duration_ms: Math.max(0, completedMs - startedMs),
        outcome: ["success", "failed", "recovered"].includes(outcome) ? outcome : "failed",
        ai_outcome: outcome === "success" ? "ai_success" : outcome === "recovered" ? "ai_failed_recovered" : "ai_failed",
        checkpoints: checkpoints.slice(0, 40),
        summary: pickSafe(summary, SAFE_SUMMARY_FIELDS),
        privacy: {
          raw_prompts_logged: false,
          raw_answers_logged: false,
          provider_body_logged: false,
          chain_of_thought_logged: false,
          raw_search_queries_logged: false,
          source_url_query_parameters_logged: false
        }
      };
      try {
        if (typeof onSnapshot === "function") onSnapshot(report);
      } catch {
        // Telemetry observers must never interfere with interview execution.
      }
      return report;
    }
  };
}

export function evaluateGoldenCase(expected, report) {
  const summary = report?.summary || {};
  const checks = [];
  const expectedActions = Array.isArray(expected?.expected_action)
    ? expected.expected_action
    : [expected?.expected_action].filter(Boolean);
  if (expectedActions.length) {
    checks.push({
      name: "decision_action",
      passed: expectedActions.includes(summary.action),
      expected: expectedActions,
      actual: summary.action ?? null
    });
  }
  if (expected?.expected_status) {
    checks.push({
      name: "answer_status",
      passed: summary.answer_status === expected.expected_status,
      expected: expected.expected_status,
      actual: summary.answer_status ?? null
    });
  }
  if (Number.isFinite(expected?.minimum_score)) {
    checks.push({
      name: "minimum_answer_quality_score",
      passed: Number.isFinite(summary.score) && summary.score >= expected.minimum_score,
      expected: ">= " + expected.minimum_score,
      actual: summary.score ?? null
    });
  }
  if (expected?.expected_outcome) {
    checks.push({
      name: "trace_outcome",
      passed: report?.outcome === expected.expected_outcome,
      expected: expected.expected_outcome,
      actual: report?.outcome ?? null
    });
  }
  if (Array.isArray(expected?.required_checkpoints)) {
    const actualNames = new Set((report?.checkpoints || []).map(item => item?.name));
    checks.push({
      name: "required_checkpoints",
      passed: expected.required_checkpoints.every(name => actualNames.has(name)),
      expected: expected.required_checkpoints,
      actual: [...actualNames]
    });
  }
  if (expected?.score_must_be_null === true) {
    checks.push({
      name: "not_assessed_is_not_zero",
      passed: summary.score === null,
      expected: null,
      actual: summary.score ?? null
    });
  }
  if (expected?.research_must_be_skipped === true) {
    const research = (report?.checkpoints || []).find(item => item?.name === "research_skipped");
    checks.push({
      name: "research_status_is_explicit",
      passed: research?.status === "skipped" && Boolean(research?.reason_code),
      expected: "skipped with reason_code",
      actual: research ? research.status + ":" + (research.reason_code || "no_reason") : null
    });
  }
  return {
    case_id: String(expected?.id || "unnamed_case"),
    passed: checks.length > 0 && checks.every(check => check.passed),
    checks
  };
}
