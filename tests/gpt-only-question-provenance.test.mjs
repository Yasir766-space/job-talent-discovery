import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const frontend = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

test("candidate-facing replies require GPT provenance", () => {
  assert.match(worker, /questionProvenance !== "gpt"/);
  assert.match(worker, /replyProvenance:\s*\{/);
  assert.match(frontend, /data\.replyProvenance\?\.source !== "gpt"/);
  assert.match(frontend, /item\.question_provenance === "gpt"/);
  assert.match(frontend, /question_provider: data\.replyProvenance\.provider/);
});

test("opening and role-intake question generation fail closed", () => {
  assert.match(worker, /gpt_role_intake_unavailable/);
  assert.match(worker, /gpt_question_unavailable/);
  assert.match(worker, /GPT role-intake generation failed/);
  assert.doesNotMatch(worker, /role_intake_fallback_used/);
  assert.doesNotMatch(worker, /deterministic_question_fallback/);
});

test("clarification and repeated-question guards do not invent replacement questions", () => {
  assert.match(worker, /GPT did not provide a valid clarification question/);
  assert.match(worker, /gpt_repeated_completed_question/);
  assert.doesNotMatch(worker, /deterministic_clarification_question/);
});

test("persisted and replayed replies require verifiable GPT provenance", () => {
  assert.match(worker, /question_provenance: "gpt"/);
  assert.match(worker, /storedReply\.question_provenance !== "gpt"/);
  assert.match(worker, /question_provider: aiConfig\.provider/);
  assert.match(worker, /question_model: aiConfig\.model/);
});
