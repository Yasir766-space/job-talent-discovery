import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");

test("topic rotation is restricted to uncovered competencies in the active role map", () => {
  const start = worker.indexOf("const mustRotateTopic");
  const end = worker.indexOf("if (forcePendingReview)", start);
  assert.ok(start >= 0 && end > start, "topic rotation block must exist");
  const rotation = worker.slice(start, end);

  assert.match(rotation, /existingInterviewState\.job_analysis\?\.competencies/);
  assert.doesNotMatch(rotation, /candidate_context\?\.responsibilities/);
  assert.doesNotMatch(rotation, /another core responsibility/);
  assert.doesNotMatch(rotation, /پیچیده‌ترین مسئله‌ای/);
  const pendingReviewStart = worker.indexOf("const reviewFocus = nextFocus || currentFocus;");
  assert.ok(pendingReviewStart >= 0, "pending review must retain the current active focus");
  const pendingReview = worker.slice(pendingReviewStart, pendingReviewStart + 500);
  assert.doesNotMatch(pendingReview, /another core responsibility/);
});

test("interviewer instructions prohibit selecting unchosen inventory responsibilities", () => {
  assert.match(worker, /only responsibilities the candidate explicitly selected or personally added/);
  assert.match(worker, /Never select an unchosen item from the original role inventory/);
  assert.match(worker, /If no uncovered competency remains in the active role map/);
});
