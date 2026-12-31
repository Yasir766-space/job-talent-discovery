import test from "node:test";
import assert from "node:assert/strict";

import {
  selectNextUnvisitedFocus,
  countClarificationAttempts
} from "../src/interview-recovery.mjs";
import { enforceSelectedAssessmentScope } from "../src/assessment-scope.mjs";
import { repeatsQuestionGoal } from "../src/question-goal-guard.mjs";
import {
  appendAssessmentTrajectory,
  summarizeAssessmentTrajectory
} from "../src/interview-trajectory.mjs";

const bankingCompetencies = [
  {
    skill_key: "account_opening",
    skill_name: "گشایش و مدیریت حساب‌ها",
    responsibility_id: "branch_customer_service",
    coverage_status: "partial"
  },
  {
    skill_key: "daily_transactions",
    skill_name: "تراکنش‌های روزمره شعبه",
    responsibility_id: "branch_customer_service",
    coverage_status: "not_tested"
  },
  {
    skill_key: "customer_complaints",
    skill_name: "درخواست‌ها و شکایات مشتریان",
    responsibility_id: "branch_customer_service",
    coverage_status: "not_tested"
  }
];

test("recovery routing skips visited banking responsibilities and continues to a new one", () => {
  const next = selectNextUnvisitedFocus({
    candidates: bankingCompetencies.map(item => item.skill_name),
    currentFocus: "گشایش و مدیریت حساب‌ها",
    askedQuestions: [
      { focus: "گشایش و مدیریت حساب‌ها", status: "not_assessed" },
      { focus: "تراکنش‌های روزمره شعبه", status: "pending" }
    ],
    pendingReviews: [{ topic: "گشایش و مدیریت حساب‌ها" }]
  });

  assert.equal(next, "درخواست‌ها و شکایات مشتریان");
});

test("scope fallback does not route back to a responsibility already visited in this interview", () => {
  const result = enforceSelectedAssessmentScope({
    previousState: {
      phase: "specialist_exploration",
      job_analysis: { competencies: bankingCompetencies }
    },
    proposedStateUpdate: {},
    currentFocus: "حوزه خارج از محدوده",
    nextFocus: "حوزه خارج از محدوده",
    nextQuestion: "یک سؤال خارج از مسئولیت‌های انتخاب‌شده"
  });

  const visited = new Set([
    "گشایش و مدیریت حساب‌ها",
    "تراکنش‌های روزمره شعبه"
  ]);
  assert.equal(visited.has(result.nextFocus), false);
  assert.equal(result.nextFocus, "درخواست‌ها و شکایات مشتریان");
});

test("clarification limit survives an intervening question from another responsibility", () => {
  const askedQuestions = [
    { focus: "گشایش و مدیریت حساب‌ها", status: "needs_clarification" },
    { focus: "تراکنش‌های روزمره شعبه", status: "completed" },
    { focus: "گشایش و مدیریت حساب‌ها", status: "pending" }
  ];

  assert.equal(
    countClarificationAttempts(askedQuestions, "گشایش و مدیریت حساب‌ها"),
    1
  );
});

test("question-goal guard blocks a reworded repeat in the same competency", () => {
  const repeated = repeatsQuestionGoal({
    askedQuestions: [{
      text: "برای افتتاح حساب چه تصمیمی می‌گیرید؟",
      focus: "گشایش و مدیریت حساب‌ها",
      question_goal: "decide"
    }],
    previousQuestion: "برای افتتاح حساب چه تصمیمی می‌گیرید؟",
    currentFocus: "گشایش و مدیریت حساب‌ها",
    nextFocus: "گشایش و مدیریت حساب‌ها",
    nextQuestionGoal: "decide",
    answerStatus: "assessed",
    action: "continue"
  });

  assert.equal(repeated, true);
});

test("trajectory retry replaces the same turn instead of counting it twice", () => {
  let state = { assessment_trajectory: { version: 1, turns: [] } };
  state = appendAssessmentTrajectory(state, {
    turn_index: 7,
    focus: "گشایش و مدیریت حساب‌ها",
    question_type: "diagnosis_reasoning",
    status: "pending_review",
    concern_type: "technical_error",
    audit_status: "not_assessed"
  });
  state = appendAssessmentTrajectory(state, {
    turn_index: 7,
    focus: "گشایش و مدیریت حساب‌ها",
    question_type: "diagnosis_reasoning",
    status: "assessed",
    concern_type: "none",
    score: 82,
    confidence: 0.8,
    audit_status: "pass"
  });

  const summary = summarizeAssessmentTrajectory(state.assessment_trajectory);
  assert.equal(summary.pending_review_turns, 0);
  assert.equal(summary.total_assessed_answers, 1);
  assert.equal(summary.by_competency.length, 1);
});
