import test from "node:test";
import assert from "node:assert/strict";
import { createSafeReviewFallback, isOpeningIntroductionTurn } from "../src/interview-recovery.mjs";

test("recognizes the first candidate response as an introduction even after an opening assistant prompt", () => {
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 1, serverProcessedTurn: 0 }), true);
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 2, serverProcessedTurn: 1 }), false);
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 1, serverProcessedTurn: 1 }), false);
});

test("safe review fallback repeats the same question and never creates a score or skill evidence", () => {
  const fallback = createSafeReviewFallback({
    turnIndex: 2,
    answer: "I installed exhaust fans at the highest point.",
    question: "How do you manage greenhouse climate?"
  });
  assert.match(fallback.reply, /How do you manage greenhouse climate\?/);
  assert.equal(fallback.decision.action, "not_assessable");
  assert.equal(fallback.answerEvaluation.status, "not_assessed");
  assert.equal(fallback.answerEvaluation.score, null);
  assert.ok(["relevance", "specificity", "reasoning", "technical_accuracy", "consistency"]
    .every(key => fallback.answerEvaluation[key] === null));
  assert.deepEqual(fallback.stateUpdate.skill_updates, []);
  assert.deepEqual(fallback.stateUpdate.confirmed_facts, []);
  assert.deepEqual(fallback.stateUpdate.unverified_claims, []);
});

test("safe review fallback handles a missing prior question without inventing one", () => {
  const fallback = createSafeReviewFallback({ turnIndex: 1, answer: "My introduction", question: "" });
  assert.match(fallback.reply, /دوباره ارسال کنید/);
  assert.equal(fallback.answerEvaluation.score, null);
});
