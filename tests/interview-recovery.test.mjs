import test from "node:test";
import assert from "node:assert/strict";
import { createSafeReviewFallback, isOpeningIntroductionTurn, hasMissingTurnContract, countClarificationAttempts } from "../src/interview-recovery.mjs";

test("recognizes the first candidate response as an introduction even after an opening assistant prompt", () => {
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 1, serverProcessedTurn: 0 }), true);
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 2, serverProcessedTurn: 1 }), false);
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 1, serverProcessedTurn: 1 }), false);
});

test("first safe-review failure asks a focused clarification instead of repeating the original question", () => {
  const fallback = createSafeReviewFallback({
    turnIndex: 2,
    answer: "Predators guarantee that no pests can enter the greenhouse.",
    question: "What results did these methods produce?"
  });
  assert.match(fallback.reply, /همین بخش را روشن کنید/);
  assert.doesNotMatch(fallback.reply, /What results did these methods produce/);
  assert.equal(fallback.decision.action, "clarify");
  assert.equal(fallback.answerEvaluation.status, "needs_clarification");
  assert.equal(fallback.answerEvaluation.score, null);
  assert.equal(fallback.answerEvaluation.follow_up_question, fallback.reply);
  assert.ok(["relevance", "specificity", "reasoning", "technical_accuracy", "consistency"]
    .every(key => fallback.answerEvaluation[key] === null));
  assert.deepEqual(fallback.stateUpdate.skill_updates, []);
  assert.deepEqual(fallback.stateUpdate.confirmed_facts, []);
  assert.deepEqual(fallback.stateUpdate.unverified_claims, []);
  assert.deepEqual(fallback.stateUpdate.pending_reviews, []);
});

test("second safe-review failure retains the answer for review and moves to another competency", () => {
  const fallback = createSafeReviewFallback({
    turnIndex: 3,
    answer: "Predators guarantee that no pests can enter the greenhouse.",
    question: "Could you clarify what you meant?",
    clarificationAttempts: 1,
    nextFocus: "climate management",
    nextQuestion: "How do you make a climate-control decision?"
  });
  assert.equal(fallback.decision.action, "pending_review");
  assert.equal(fallback.answerEvaluation.status, "not_assessed");
  assert.equal(fallback.answerEvaluation.score, null);
  assert.equal(fallback.stateUpdate.pending_reviews.length, 1);
  assert.equal(fallback.stateUpdate.pending_reviews[0].quote, "Predators guarantee that no pests can enter the greenhouse.");
  assert.equal(fallback.stateUpdate.pending_reviews[0].question, "Could you clarify what you meant?");
  assert.match(fallback.reply, /امتیاز مثبت یا منفی ثبت نمی‌شود/);
  assert.match(fallback.reply, /How do you make a climate-control decision/);
  assert.deepEqual(fallback.stateUpdate.skill_updates, []);
});

test("clarification attempt counter skips the latest unanswered clarification prompt", () => {
  const asked = [
    { focus: "pest management", status: "needs_clarification" },
    { focus: "pest management", status: "pending" }
  ];
  assert.equal(countClarificationAttempts(asked, "pest management"), 1);
  asked.splice(1, 1, { focus: "pest management", status: "needs_clarification" });
  asked.push({ focus: "pest management", status: "pending" });
  assert.equal(countClarificationAttempts(asked, "pest management"), 2);
});
test("safe review fallback can request clarification even when the previous question is unavailable", () => {
  const fallback = createSafeReviewFallback({ turnIndex: 1, answer: "My introduction", question: "" });
  assert.equal(fallback.decision.action, "clarify");
  assert.match(fallback.reply, /همین بخش را روشن کنید/);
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

test("safe review fallback uses the candidate language instead of forcing Persian", () => {
  const english = createSafeReviewFallback({
    turnIndex: 4,
    answer: "I checked the relay voltage.",
    question: "What did you measure?",
    language: "en"
  });
  assert.match(english.reply, /please clarify this part/i);
  assert.doesNotMatch(english.reply, /برای اینکه پاسخ/);
  const turkish = createSafeReviewFallback({
    turnIndex: 5,
    answer: "Röleyi kontrol ettim.",
    question: "Ne ölçtünüz?",
    language: "tr"
  });
  assert.match(turkish.reply, /Yanıtınızı adil/);
});


test("explicit language-change turns are exempt from answer scoring, including during role intake", () => {
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: true,
    isOpeningIntroduction: false,
    answerEvaluation: null,
    orchestrationDecision: { action: "language_change", next_focus: "role_responsibilities" }
  }), false);
});

test("a missing decision is still rejected even when no assessment exists", () => {
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: true,
    isOpeningIntroduction: false,
    answerEvaluation: null,
    orchestrationDecision: null
  }), true);
});


test("role-responsibility intake turns are exempt from the answer-assessment contract", () => {
  assert.equal(hasMissingTurnContract({
    hasCandidateMessage: true,
    isOpeningIntroduction: false,
    isContextOnlyTurn: true,
    answerEvaluation: null,
    orchestrationDecision: { action: "specialist_question", next_focus: "nutrient management" }
  }), false);
});


test("provider payload failure preserves the answer without scoring or requesting clarification", async () => {
  const { createProviderFailureFallback } = await import("../src/interview-recovery.mjs");
  const answer = "پاسخ فنی کارجو دربارهٔ سیستم";
  const result = createProviderFailureFallback({
    turnIndex: 7,
    answer,
    nextFocus: "electrical diagnostics",
    nextQuestion: "مهم‌ترین تصمیم شما در عیب‌یابی برق چیست؟",
    language: "fa"
  });
  assert.equal(result.answerEvaluation.status, "not_assessed");
  assert.equal(result.answerEvaluation.score, null);
  assert.equal(result.answerEvaluation.answer_excerpt, answer);
  assert.equal(result.answerEvaluation.follow_up_question, null);
  assert.equal(result.answerEvaluation.concern_type, "not_applicable");
  assert.equal(result.decision.action, "specialist_question");
  assert.match(result.reply, /بدون امتیاز/);
  assert.match(result.reply, /عیب‌یابی برق/);
  assert.deepEqual(result.stateUpdate.skill_updates, []);
  assert.equal(Object.hasOwn(result.stateUpdate, "pending_reviews"), false);
});
