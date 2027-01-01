import test from "node:test";
import assert from "node:assert/strict";
import { createCentralMonitorPayload, persistAiMonitorReport } from "../src/ai-monitor-persistence.mjs";
import { createAiMonitor } from "../src/ai-monitor.mjs";

const baseReport = {
  schema_version: 1,
  trace_id: "trace-central-1",
  environment: "test",
  started_at: "2026-12-31T08:00:00.000Z",
  completed_at: "2026-12-31T08:00:01.000Z",
  total_duration_ms: 1000,
  outcome: "recovered",
  ai_outcome: "ai_failed_recovered",
  checkpoints: [{
    name: "provider_request",
    status: "failed",
    at: "2026-12-31T08:00:00.500Z",
    elapsed_ms: 500,
    provider: "aradcloud",
    model: "deepseek-v4.1-flash",
    http_status: 503,
    reason_code: "provider_http_error",
    raw_answer: "private candidate answer",
    job_role: "private role context",
    work_country: "private country",
    authorization: "secret"
  }],
  summary: {
    answer_status: "not_assessed",
    action: "context_question",
    reason_summary: "private free-form text",
    raw_answer: "private answer"
  }
};

test("central payload keeps operational diagnostics and removes candidate/private fields", () => {
  const payload = createCentralMonitorPayload(baseReport, "test-build-123");
  assert.equal(payload.trace_id, "trace-central-1");
  assert.equal(payload.worker_version, "test-build-123");
  assert.equal(payload.report.checkpoints[0].provider, "aradcloud");
  assert.equal(payload.report.checkpoints[0].http_status, 503);
  assert.equal(payload.report.checkpoints[0].raw_answer, undefined);
  assert.equal(payload.report.checkpoints[0].job_role, undefined);
  assert.equal(payload.report.checkpoints[0].work_country, undefined);
  assert.equal(payload.report.checkpoints[0].authorization, undefined);
  assert.equal(payload.report.summary.answer_status, "not_assessed");
  assert.equal(payload.report.summary.reason_summary, undefined);
  assert.equal(payload.report.summary.raw_answer, undefined);
});

test("central payload rejects production and successful reports", () => {
  assert.equal(createCentralMonitorPayload({ ...baseReport, environment: "production" }), null);
  assert.equal(createCentralMonitorPayload({ ...baseReport, outcome: "success" }), null);
});

test("central persistence uses server-only key and is idempotent by trace id", async () => {
  let request;
  const result = await persistAiMonitorReport({
    report: baseReport,
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SECRET_KEY: "sb_secret_test_only"
    },
    workerVersion: "build-1",
    fetchImpl: async (url, init) => {
      request = { url, init };
      return { ok: true, status: 201 };
    }
  });
  assert.deepEqual(result, { saved: true });
  assert.equal(request.url, "https://example.supabase.co/rest/v1/jtd_ai_monitor_reports?on_conflict=trace_id");
  assert.equal(request.init.method, "POST");
  assert.equal(request.init.headers.apikey, "sb_secret_test_only");
  assert.equal(request.init.headers.Prefer, "resolution=ignore-duplicates,return=minimal");
  assert.equal(JSON.parse(request.init.body).trace_id, "trace-central-1");
});

test("telemetry storage failures never throw into the interview request", async () => {
  const result = await persistAiMonitorReport({
    report: baseReport,
    env: { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_test_only" },
    fetchImpl: async () => { throw new Error("network down"); }
  });
  assert.deepEqual(result, { saved: false, reason_code: "telemetry_storage_unavailable" });
});

test("missing secret key safely disables central persistence", async () => {
  const result = await persistAiMonitorReport({
    report: baseReport,
    env: { SUPABASE_URL: "https://example.supabase.co" },
    fetchImpl: async () => { throw new Error("must not be called"); }
  });
  assert.deepEqual(result, { saved: false, reason_code: "telemetry_storage_not_configured" });
});

test("monitor snapshot observer receives report and cannot break snapshot on error", () => {
  let observed = null;
  const monitor = createAiMonitor({
    now: () => 1000,
    idFactory: () => "trace-observer",
    onSnapshot(report) { observed = report; }
  });
  const report = monitor.snapshot("failed");
  assert.equal(observed.trace_id, "trace-observer");
  assert.equal(report.trace_id, observed.trace_id);

  const safeMonitor = createAiMonitor({
    now: () => 1000,
    onSnapshot() { throw new Error("observer failure"); }
  });
  assert.equal(safeMonitor.snapshot("failed").outcome, "failed");
});
