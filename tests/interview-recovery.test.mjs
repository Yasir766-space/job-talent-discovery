import test from "node:test";
import assert from "node:assert/strict";
import { createSafeReviewFallback, isOpeningIntroductionTurn, isOpeningIntroductionRecoveryRetry, hasMissingTurnContract, countClarificationAttempts, canAskClarification, normalizeInterviewFocus, selectNextUnvisitedFocus } from "../src/interview-recovery.mjs";

test("recognizes the first candidate response as an introduction even after an opening assistant prompt", () => {
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 1, serverProcessedTurn: 0 }), true);
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 2, serverProcessedTurn: 1 }), false);
  assert.equal(isOpeningIntroductionTurn({ answerTurnIndex: 1, serverProcessedTurn: 1 }), false);
});

test("an automated review failure is a service issue, not candidate ambiguity", () => {
  const fallback = createSafeReviewFallback({
    turnIndex: 2,
    answer: "Predators guarantee that no pests can enter the greenhouse.",
    question: "What results did these methods produce?",
    nextFocus: "climate management",
    nextQuestion: "How do you make a climate-control decision?",
    reviewTopic: "pest management"
  });
  assert.match(fallback.reply, /خطای فنی/);
  assert.match(fallback.reply, /How do you make a climate-control decision/);
  assert.equal(fallback.decision.action, "pending_review");
  assert.equal(fallback.answerEvaluation.status, "not_assessed");
  assert.equal(fallback.answerEvaluation.score, null);
  assert.equal(fallback.answerEvaluation.follow_up_question, null);
  assert.equal(fallback.stateUpdate.pending_reviews.length, 1);
  assert.equal(fallback.stateUpdate.pending_reviews[0].quote, "Predators guarantee that no pests can enter the greenhouse.");
  assert.equal(fallback.stateUpdate.pending_reviews[0].question, "What results did these methods produce?");
  assert.equal(fallback.stateUpdate.pending_reviews[0].topic, "pest management");
  assert.equal(fallback.stateUpdate.current_focus, "climate management");
  assert.deepEqual(fallback.stateUpdate.skill_updates, []);
  assert.deepEqual(fallback.stateUpdate.confirmed_facts, []);
  assert.deepEqual(fallback.stateUpdate.unverified_claims, []);
});

test("Persian and zero-width non-joiner focus names are normalized correctly", () => {
  const focus = "برنامه‌ریزی و انتخاب محصول";
  assert.equal(normalizeInterviewFocus(focus), normalizeInterviewFocus("برنامه ریزی و انتخاب محصول"));
  const asked = [
    { focus, status: "needs_clarification" },
    { focus: "برنامه ریزی و انتخاب محصول", status: "pending" }
  ];
  assert.equal(countClarificationAttempts(asked, focus), 1);
  assert.equal(canAskClarification(asked, focus), false);
  assert.equal(canAskClarification([], focus), true);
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
test("safe review fallback never asks the candidate to clarify when the review itself failed", () => {
  const fallback = createSafeReviewFallback({ turnIndex: 1, answer: "My introduction", question: "" });
  assert.equal(fallback.decision.action, "pending_review");
  assert.equal(fallback.answerEvaluation.status, "not_assessed");
  assert.equal(fallback.answerEvaluation.score, null);
  assert.equal(fallback.answerEvaluation.follow_up_question, null);
});

test("opening introduction fallback moves forward without asking the candidate to repeat their introduction", async () => {
  const { createOpeningIntroductionFallback } = await import("../src/interview-recovery.mjs");
  const reply = createOpeningIntroductionFallback({ answer: "Greenhouse head grower with 14 years experience" });
  assert.match(reply, /Irrigation, fertigation/);
  assert.match(reply, /You can choose several areas/);
  assert.match(reply, /how many years/i);
  assert.doesNotMatch(reply, /repeat|resend|again/i);
});

test("opening introduction fallback is role-aware and supports Persian", async () => {
  const { createOpeningIntroductionFallback } = await import("../src/interview-recovery.mjs");
  const reply = createOpeningIntroductionFallback({ answer: "سرپرست گلخانه با ۱۴ سال سابقه" });
  assert.match(reply, /تغذیه، آبیاری/);
  assert.match(reply, /می‌توانید چند مورد را انتخاب کنید/);
  assert.match(reply, /حدود سابقه/);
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
  assert.match(english.reply, /technical issue/i);
  assert.match(english.reply, /without a score/i);
  assert.doesNotMatch(english.reply, /برای اینکه پاسخ/);
  const turkish = createSafeReviewFallback({
    turnIndex: 5,
    answer: "Röleyi kontrol ettim.",
    question: "Ne ölçtünüz?",
    language: "tr"
  });
  assert.match(turkish.reply, /teknik bir sorun/i);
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


test("recovery skips every responsibility that has already been asked or retained", () => {
  const next = selectNextUnvisitedFocus({
    candidates: [
      "کشت و مراقبت از گیاهان",
      "کنترل آب و هوا و محیط",
      "مدیریت آفات و بیماری‌ها",
      "برداشت و پس از برداشت"
    ],
    currentFocus: "کنترل آب و هوا و محیط",
    askedQuestions: [
      { focus: "کشت و مراقبت از گیاهان", status: "completed" },
      { focus: "کنترل آب و هوا و محیط", status: "pending" }
    ],
    pendingReviews: [
      { topic: "کشت و مراقبت از گیاهان" },
      { topic: "کنترل آب و هوا و محیط" }
    ]
  });
  assert.equal(next, "مدیریت آفات و بیماری‌ها");
});

test("recovery uses normalized Persian focus names and never selects a previously assessed skill", () => {
  const next = selectNextUnvisitedFocus({
    candidates: ["برنامه‌ریزی کشت", "مدیریت تغذیه", "مدیریت اقلیم"],
    currentFocus: "مدیریت اقلیم",
    askedQuestions: [{ focus: "برنامه ریزی کشت", status: "completed" }],
    skills: [{ skill_name: "مدیریت تغذیه" }]
  });
  assert.equal(next, "another core responsibility");
});

test("safe review fallback makes its next question specific to the selected next focus", () => {
  const climate = createSafeReviewFallback({
    turnIndex: 3,
    answer: "I monitored the crop.",
    question: "What did you do?",
    nextFocus: "climate management",
    language: "en"
  });
  const finance = createSafeReviewFallback({
    turnIndex: 4,
    answer: "I reconciled the invoices.",
    question: "What did you do?",
    nextFocus: "financial planning",
    language: "en"
  });
  assert.match(climate.reply, /Suppose an unexpected problem occurs in climate management/);
  assert.match(finance.reply, /Suppose an unexpected problem occurs in financial planning/);
  assert.match(climate.reply, /find its cause, fix it, and verify/);
  assert.doesNotMatch(climate.reply, /what specialist decision do you personally make/i);
  assert.notEqual(climate.reply, finance.reply);
});

test("opening introduction provider failure preserves profile and leaves role identification pending", async () => {
  const { createOpeningIntroductionRecovery } = await import("../src/interview-recovery.mjs");
  const recovery = createOpeningIntroductionRecovery({
    answer: "Candidate professional profile: Greenhouse head grower, 17 years",
    turnIndex: 1,
    language: "en"
  });
  assert.match(recovery.reply, /profile were saved/i);
  assert.match(recovery.reply, /job-title analysis/i);
  assert.doesNotMatch(recovery.reply, /move to another area|suppose an unexpected problem/i);
  assert.equal(recovery.decision.action, "pending_review");
  assert.equal(recovery.decision.next_focus, "role title confirmation");
  assert.match(recovery.reply, /empty message/i);
  assert.equal("answerEvaluation" in recovery, false);
  assert.equal(recovery.stateUpdate.opening_profile_retry, true);
  assert.equal(recovery.stateUpdate.phase, "context");
  assert.equal(recovery.stateUpdate.current_focus, "role title confirmation");
  assert.match(recovery.stateUpdate.open_questions[0], /confirm the job title/i);
});

test("opening profile recovery can be retried under the same turn without reusing recovery as conversation context", () => {
  const storedHistory = [
    { role: "user", content: "Candidate professional profile: Greenhouse head grower, 17 years" },
    { role: "assistant", content: "Temporary technical issue.", reply_source: "system_recovery", opening_profile_retry: true }
  ];
  const interviewState = { last_processed_turn: 1, current_focus: "role title confirmation", opening_profile_retry: true };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    assert.equal(isOpeningIntroductionRecoveryRetry({ history: storedHistory, interviewState }), true);
  }
  assert.equal(isOpeningIntroductionRecoveryRetry({
    history: [
      ...storedHistory,
      { role: "user", content: "Please retry the analysis." }
    ],
    interviewState
  }), false);
  assert.equal(isOpeningIntroductionRecoveryRetry({
    history: storedHistory,
    interviewState: { ...interviewState, current_focus: "pest management" }
  }), false);
  assert.equal(isOpeningIntroductionRecoveryRetry({
    history: storedHistory,
    interviewState: { ...interviewState, opening_profile_retry: false }
  }), false);
  assert.equal(isOpeningIntroductionRecoveryRetry({
    history: [
      { role: "user", content: "I repaired the motor." },
      { role: "assistant", content: "Temporary technical issue.", reply_source: "system_recovery", opening_profile_retry: true }
    ],
    interviewState: { last_processed_turn: 1, current_focus: "motor repair" }
  }), false);
});

test("opening introduction recovery uses the candidate language and never claims the role was identified", async () => {
  const { createOpeningIntroductionRecovery } = await import("../src/interview-recovery.mjs");
  const persian = createOpeningIntroductionRecovery({ answer: "سرپرست گلخانه", language: "fa" });
  const turkish = createOpeningIntroductionRecovery({ answer: "Sera yöneticisi", language: "tr" });
  assert.match(persian.reply, /تحلیل عنوان شغلی کامل نشد/);
  assert.match(turkish.reply, /iş unvanı analizi tamamlanamadı/);
  assert.doesNotMatch(persian.reply, /عنوان شغلی شما .* است/);
});
