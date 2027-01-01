import test from "node:test";
import assert from "node:assert/strict";
import { createAiMonitor, evaluateGoldenCase } from "../src/ai-monitor.mjs";

test("monitor emits bounded safe checkpoints and excludes unapproved content", () => {
  let clock = Date.parse("2026-12-21T00:00:00.000Z");
  const monitor = createAiMonitor({ now: () => clock, idFactory: () => "trace-test-1" });
  monitor.mark("request_received");
  clock += 35;
  monitor.mark("provider_call", "failed", {
    provider: "groq", http_status: 400, reason_code: "provider_http_error",
    raw_answer: "candidate private answer", prompt: "hidden prompt", authorization: "Bearer secret"
  });
  const report = monitor.snapshot("failed", {
    answer_status: "needs_clarification", action: "clarify", score: 75,
    reason_summary: "A detail needs clarification.", chain_of_thought: "must never be included"
  });
  assert.equal(report.trace_id, "trace-test-1");
  assert.equal(report.total_duration_ms, 35);
  assert.equal(report.started_at, "2026-12-21T00:00:00.000Z");
  assert.equal(report.checkpoints[1].http_status, 400);
  assert.equal(report.checkpoints[1].raw_answer, undefined);
  assert.equal(report.checkpoints[1].prompt, undefined);
  assert.equal(report.checkpoints[1].authorization, undefined);
  assert.equal(report.summary.chain_of_thought, undefined);
  assert.equal(report.privacy.chain_of_thought_logged, false);
});

test("monitor caps trace length and normalizes unsupported status/outcome", () => {
  let clock = 1000;
  const monitor = createAiMonitor({ now: () => clock, idFactory: () => "trace-cap" });
  for (let i = 0; i < 55; i++) {
    clock += 1;
    monitor.mark("checkpoint_" + i, "not-a-status", { score: i });
  }
  const report = monitor.snapshot("unexpected");
  assert.equal(report.checkpoints.length, 40);
  assert.equal(report.checkpoints[0].status, "warning");
  assert.equal(report.outcome, "failed");
});

test("research telemetry records bounded metadata and strips URL query strings", () => {
  const monitor = createAiMonitor({ now: () => 1000, idFactory: () => "trace-research" });
  monitor.markResearch("sources_retrieved", "passed", {
    job_role: "automotive mechanic", work_country: "Iran",
    research_engine: "configured_search_adapter", query_category: "role_problem_research",
    source_count: 2, source_domains: ["manufacturer.example", "technical.example"],
    source_titles: ["Service manual", "Technical bulletin"],
    source_urls: ["https://technical.example/doc?id=private&token=secret", "http://unsafe.example/a"],
    source_quality: ["manufacturer_documentation", "technical_reference"],
    raw_search_query: "private raw search query", raw_answer: "private candidate answer"
  });
  const report = monitor.snapshot("success", {
    job_research_status: "completed", research_source_count: 2, raw_answer: "must not appear"
  });
  const step = report.checkpoints[0];
  assert.equal(step.source_count, 2);
  assert.deepEqual(step.source_domains, ["manufacturer.example", "technical.example"]);
  assert.deepEqual(step.source_urls, ["https://technical.example/doc"]);
  assert.equal(step.raw_search_query, undefined);
  assert.equal(step.raw_answer, undefined);
  assert.equal(report.summary.raw_answer, undefined);
  assert.equal(report.privacy.raw_search_queries_logged, false);
  assert.equal(report.privacy.source_url_query_parameters_logged, false);
});

test("research monitor rejects unknown checkpoint names", () => {
  const monitor = createAiMonitor({ now: () => 1000, idFactory: () => "trace-invalid-research" });
  monitor.markResearch("invented_research_stage", "passed", { source_count: 5 });
  const report = monitor.snapshot("failed");
  assert.equal(report.checkpoints[0].name, "research_monitor_validation");
  assert.equal(report.checkpoints[0].status, "failed");
});

test("golden evaluator detects wrong action, wrong status and unfair context scoring", () => {
  const report = { summary: { action: "context_question", answer_status: "assessed", score: 38 } };
  const expected = { id: "context_only_intro", expected_action: "context_question", expected_status: "assessed", minimum_score: 70 };
  const result = evaluateGoldenCase(expected, report);
  assert.equal(result.passed, false);
  assert.equal(result.checks[0].passed, true);
  assert.equal(result.checks[1].passed, true);
  assert.equal(result.checks[2].passed, false);
  assert.deepEqual(result.checks.map(item => item.name), ["decision_action", "answer_status", "minimum_answer_quality_score"]);
});

test("golden evaluator keeps not-assessed distinct from a zero score", () => {
  const result = evaluateGoldenCase(
    { id: "greeting", expected_action: "not_assessable", expected_status: "not_assessed", score_must_be_null: true },
    { summary: { action: "not_assessable", answer_status: "not_assessed", score: null } }
  );
  assert.equal(result.passed, true);
});

test("golden evaluator checks expected execution checkpoints and outcome", () => {
  const result = evaluateGoldenCase(
    { id: "successful_turn", expected_outcome: "success", required_checkpoints: ["decision_gate", "memory_update_validation"] },
    { outcome: "success", checkpoints: [{ name: "decision_gate" }, { name: "memory_update_validation" }], summary: {} }
  );
  assert.equal(result.passed, true);
});

test("golden evaluator requires explicit skipped status when job research is not integrated", () => {
  const result = evaluateGoldenCase(
    { id: "research_not_integrated", research_must_be_skipped: true },
    { checkpoints: [{ name: "research_skipped", status: "skipped", reason_code: "research_not_integrated" }] }
  );
  assert.equal(result.passed, true);
});

test("scoring observer status is included in the safe monitor report", () => {
  const monitor = createAiMonitor({ now: () => 1000, idFactory: () => "trace-scoring-audit" });
  monitor.mark("scoring_observer", "passed", {
    reason_code: "score_fairness_validated",
    answer_status: "assessed",
    score: 88,
    raw_answer: "private candidate answer"
  });
  const report = monitor.snapshot("success", {
    answer_status: "assessed",
    score: 88,
    scoring_audit_status: "pass",
    raw_answer: "must not appear"
  });
  assert.equal(report.checkpoints[0].name, "scoring_observer");
  assert.equal(report.checkpoints[0].reason_code, "score_fairness_validated");
  assert.equal(report.checkpoints[0].raw_answer, undefined);
  assert.equal(report.summary.scoring_audit_status, "pass");
  assert.equal(report.summary.raw_answer, undefined);
});

test("monitor retains safe provider error codes and recovery markers", () => {
  const monitor = createAiMonitor({ now: () => 1000, idFactory: () => "trace-provider-recovery" });
  monitor.mark("orchestrator_analysis", "failed", {
    http_status: 400,
    provider_error_code: "invalid_request_error",
    provider_error_type: "invalid_request_error",
    raw_provider_body: "private request content"
  });
  monitor.mark("orchestrator_safe_recovery", "warning", {
    fallback_action: "clarify",
    clarification_attempts: 1,
    moved_to_next_focus: false,
    raw_answer: "private candidate answer"
  });
  const report = monitor.snapshot("recovered");
  assert.equal(report.checkpoints[0].provider_error_code, "invalid_request_error");
  assert.equal(report.checkpoints[0].provider_error_type, "invalid_request_error");
  assert.equal(report.checkpoints[0].raw_provider_body, undefined);
  assert.equal(report.checkpoints[1].fallback_action, "clarify");
  assert.equal(report.checkpoints[1].clarification_attempts, 1);
  assert.equal(report.checkpoints[1].moved_to_next_focus, false);
  assert.equal(report.checkpoints[1].raw_answer, undefined);
});


test("monitor distinguishes successful AI from recovered AI failure", () => {
  const monitor = createAiMonitor({ now: () => 1000, idFactory: () => "trace-outcome" });
  assert.equal(monitor.snapshot("success").ai_outcome, "ai_success");
  assert.equal(monitor.snapshot("recovered").ai_outcome, "ai_failed_recovered");
  assert.equal(monitor.snapshot("failed").ai_outcome, "ai_failed");
});

test("monitor retains only the safe provider parameter identifier", () => {
  const monitor = createAiMonitor({ now: () => 1000, idFactory: () => "trace-parameter" });
  monitor.mark("provider_request", "failed", {
    provider_error_parameter: "response_format",
    raw_provider_body: "private"
  });
  const report = monitor.snapshot("failed");
  assert.equal(report.checkpoints[0].provider_error_parameter, "response_format");
  assert.equal(report.checkpoints[0].raw_provider_body, undefined);
});


test("monitor retains only bounded sanitized provider error messages", () => {
  const monitor = createAiMonitor({ now: () => 1000, idFactory: () => "trace-provider-message" });
  monitor.mark("provider_request", "failed", {
    provider_error_message: "Unsupported parameter: temperature",
    raw_provider_body: "must not appear"
  });
  const report = monitor.snapshot("failed");
  assert.equal(report.checkpoints[0].provider_error_message, "Unsupported parameter: temperature");
  assert.equal(report.checkpoints[0].raw_provider_body, undefined);
});
