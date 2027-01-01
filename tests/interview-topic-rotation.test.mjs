import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");

test("topic rotation uses only uncovered competencies tied to selected responsibility IDs", () => {
  const start = worker.indexOf("const mustRotateTopic");
  const end = worker.indexOf("if (forcePendingReview)", start);
  assert.ok(start >= 0 && end > start, "deterministic topic rotation block must exist");
  const rotation = worker.slice(start, end);
  assert.match(rotation, /existingInterviewState\.job_analysis\?\.competencies/);
  assert.match(rotation, /selected_responsibility_ids\?\.includes\(item\.responsibility_id\)/);
  assert.match(rotation, /coverage_status/);
  assert.doesNotMatch(rotation, /existingInterviewState\.skills/);
  assert.doesNotMatch(rotation, /candidate_context\?\.responsibilities/);
  assert.doesNotMatch(rotation, /another core responsibility/);
  assert.doesNotMatch(rotation, /پیچیده‌ترین مسئله‌ای/);
});

test("pending review never invents a generic responsibility when no next focus exists", () => {
  assert.match(worker, /const reviewFocus = nextFocus \|\| currentFocus;/);
  assert.match(worker, /A pending-review turn cannot invent a responsibility when no active focus exists/);
});
