import test from "node:test";
import assert from "node:assert/strict";
import { createSafeReviewFallback, isOpeningIntroductionTurn, hasMissingTurnContract } from "../src/interview-recovery.mjs";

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

test("opening introduction fallback moves forward without asking the candidate to repeat their introduction", async () => {
  const { createOpeningIntroductionFallback } = await import("../src/interview-recovery.mjs");
  const reply = createOpeningIntroductionFallback({ answer: "Greenhouse head grower with 14 years experience" });
  assert.match(reply, /Irrigation, fertigation/);
  assert.match(reply, /You can choose several areas/);
  assert.doesNotMatch(reply, /repeat|resend|again/i);
});

test("opening introduction fallback is role-aware and supports Persian", async () => {
  const { createOpeningIntroductionFallback } = await import("../src/interview-recovery.mjs");
  const reply = createOpeningIntroductionFallback({ answer: "سرپرست گلخانه با ۱۴ سال سابقه" });
  assert.match(reply, /تغذیه، آبیاری/);
  assert.match(reply, /می‌توانید چند مورد را انتخاب کنید/);
});


test("opening introduction with no assessment is exempt from the assessment contract guard", () => {
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: true,
    isOpeningIntroduction: true,
    answerEvaluation: null,
    orchestrationDecision: { action: "context_question" }
  }), false);
});

test("regular candidate answers still require both assessment and orchestration decisions", () => {
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: true,
    isOpeningIntroduction: false,
    answerEvaluation: null,
    orchestrationDecision: { action: "not_assessable" }
  }), true);
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: true,
    isOpeningIntroduction: false,
    answerEvaluation: { status: "not_assessed" },
    orchestrationDecision: null
  }), true);
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: true,
    isOpeningIntroduction: false,
    answerEvaluation: { status: "assessed", score: 80 },
    orchestrationDecision: { action: "continue" }
  }), false);
});

test("a request without a candidate message does not require an assessment contract", () => {
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: false,
    isOpeningIntroduction: false,
    answerEvaluation: null,
    orchestrationDecision: null
  }), false);
});
