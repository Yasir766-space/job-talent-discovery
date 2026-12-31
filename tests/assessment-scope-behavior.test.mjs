import test from "node:test";
import assert from "node:assert/strict";
import { enforceSelectedAssessmentScope } from "../src/assessment-scope.mjs";

const previousState = {
  phase: "specialist_exploration",
  current_focus: "engine diagnostics",
  job_analysis: {
    role_title: "Gasoline vehicle mechanic",
    competencies: [
      {
        skill_key: "engine_diagnostics",
        skill_name: "Engine diagnostics",
        coverage_status: "partial"
      },
      {
        skill_key: "suspension",
        skill_name: "Suspension and steering",
        coverage_status: "not_tested"
      }
    ]
  }
};

test("blocks an unselected automotive electrical question and redirects to selected suspension", () => {
  const result = enforceSelectedAssessmentScope({
    previousState,
    currentFocus: "engine diagnostics",
    nextFocus: "automotive electrical systems",
    nextQuestion: "The battery light stays on after startup. How would you test the alternator and charging system?",
    proposedStateUpdate: {
      job_analysis: {
        competencies: [
          ...previousState.job_analysis.competencies,
          { skill_key: "electrical_systems", skill_name: "Electrical systems", coverage_status: "not_tested" }
        ]
      },
      skill_updates: [
        { skill_key: "engine_diagnostics", level: 3 },
        { skill_key: "electrical_systems", level: 2 }
      ]
    }
  });

  assert.equal(result.blocked, true);
  assert.equal(result.nextFocus, "Suspension and steering");
  assert.match(result.nextQuestion, /Suspension and steering/);
  assert.deepEqual(
    result.stateUpdate.job_analysis.competencies.map(item => item.skill_key),
    ["engine_diagnostics", "suspension"]
  );
  assert.deepEqual(
    result.stateUpdate.skill_updates.map(item => item.skill_key),
    ["engine_diagnostics"]
  );
});

test("blocks an out-of-scope next focus even when the question wording is generic", () => {
  const result = enforceSelectedAssessmentScope({
    previousState,
    currentFocus: "engine diagnostics",
    nextFocus: "brakes",
    nextQuestion: "Describe how you would diagnose a difficult fault in this area.",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, true);
  assert.equal(result.nextFocus, "Suspension and steering");
});

test("keeps a valid question within the selected engine-diagnostics responsibility", () => {
  const result = enforceSelectedAssessmentScope({
    previousState,
    currentFocus: "engine diagnostics",
    nextFocus: "Engine diagnostics",
    nextQuestion: "A cylinder has intermittent misfires under load. Which diagnostic measurement would you perform first?",
    proposedStateUpdate: {
      skill_updates: [{ skill_key: "engine_diagnostics", level: 3 }]
    }
  });

  assert.equal(result.blocked, undefined);
  assert.equal(result.nextFocus, "Engine diagnostics");
  assert.deepEqual(result.stateUpdate.skill_updates, [
    { skill_key: "engine_diagnostics", level: 3 }
  ]);
});

test("allows a battery check when it is a necessary diagnostic step inside selected engine work", () => {
  const result = enforceSelectedAssessmentScope({
    previousState,
    currentFocus: "engine diagnostics",
    nextFocus: "Engine diagnostics",
    nextQuestion: "The engine cranks slowly. Before concluding there is an engine fault, would you check battery voltage?",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, undefined);
  assert.equal(result.nextFocus, "Engine diagnostics");
});

test("allows electrical questions when the candidate selected electrical systems", () => {
  const electricalState = {
    ...previousState,
    job_analysis: {
      competencies: [
        ...previousState.job_analysis.competencies,
        { skill_key: "electrical_systems", skill_name: "Automotive electrical systems", coverage_status: "not_tested" }
      ]
    }
  };
  const result = enforceSelectedAssessmentScope({
    previousState: electricalState,
    currentFocus: "engine diagnostics",
    nextFocus: "Automotive electrical systems",
    nextQuestion: "The battery warning light remains on. How would you test the alternator?",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, undefined);
  assert.equal(result.nextFocus, "Automotive electrical systems");
});

test("blocks a Persian battery and alternator question when electrical work was not selected", () => {
  const result = enforceSelectedAssessmentScope({
    previousState,
    currentFocus: "engine diagnostics",
    nextFocus: "Engine diagnostics",
    nextQuestion: "چراغ باتری بعد از روشن شدن خودرو خاموش نمی‌شود؛ چطور دینام و سیستم شارژ را بررسی می‌کنید؟",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, true);
  assert.equal(result.nextFocus, "Suspension and steering");
});

test("does not apply automotive electrical keyword rules to a non-automotive role", () => {
  const nonAutomotiveState = {
    ...previousState,
    job_analysis: {
      role_title: "Industrial power systems technician",
      competencies: [
        { skill_key: "engine_diagnostics", skill_name: "Engine diagnostics", coverage_status: "partial" },
        { skill_key: "suspension", skill_name: "Suspension and steering", coverage_status: "not_tested" }
      ]
    }
  };
  const result = enforceSelectedAssessmentScope({
    previousState: nonAutomotiveState,
    currentFocus: "engine diagnostics",
    nextFocus: "Engine diagnostics",
    nextQuestion: "How would you inspect an alternator in an industrial generator?",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, undefined);
  assert.equal(result.nextFocus, "Engine diagnostics");
});

test("does not enforce specialist scope during role discovery", () => {
  const result = enforceSelectedAssessmentScope({
    previousState: { ...previousState, phase: "context" },
    currentFocus: "role responsibilities",
    nextFocus: "Electrical systems",
    nextQuestion: "Which responsibilities do you want assessed?",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.enforced, false);
  assert.equal(result.nextFocus, "Electrical systems");
});


test("scope fallback prefers an unvisited selected competency over previously visited areas", () => {
  const bankingState = {
    phase: "specialist_exploration",
    current_focus: "تراکنش‌های روزمره شعبه",
    asked_questions: [
      { text: "سؤال درباره افتتاح حساب", focus: "گشایش و مدیریت حساب‌ها", status: "completed" },
      { text: "سؤال درباره تراکنش‌ها", focus: "تراکنش‌های روزمره شعبه", status: "pending" }
    ],
    job_analysis: {
      role_title: "Bank branch customer service officer",
      competencies: [
        { skill_key: "account_opening", skill_name: "گشایش و مدیریت حساب‌ها", coverage_status: "partial" },
        { skill_key: "daily_transactions", skill_name: "تراکنش‌های روزمره شعبه", coverage_status: "not_tested" },
        { skill_key: "customer_complaints", skill_name: "درخواست‌ها و شکایات مشتریان", coverage_status: "not_tested" }
      ]
    }
  };

  const result = enforceSelectedAssessmentScope({
    previousState: bankingState,
    currentFocus: bankingState.current_focus,
    nextFocus: "حوزه خارج از محدوده",
    nextQuestion: "یک سؤال خارج از مسئولیت‌های انتخاب‌شده",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, true);
  assert.equal(result.nextFocus, "درخواست‌ها و شکایات مشتریان");
  assert.match(result.nextQuestion, /درخواست‌ها و شکایات مشتریان/);
  assert.equal(result.stateUpdate.current_focus, "درخواست‌ها و شکایات مشتریان");
});

test("scope fallback may revisit an incomplete area only when no unvisited eligible area remains", () => {
  const previouslyVisitedState = {
    ...previousState,
    asked_questions: [
      { text: "Engine question", focus: "Engine diagnostics", status: "completed" },
      { text: "Suspension question", focus: "Suspension and steering", status: "completed" }
    ]
  };

  const result = enforceSelectedAssessmentScope({
    previousState: previouslyVisitedState,
    currentFocus: "Engine diagnostics",
    nextFocus: "out of scope",
    nextQuestion: "Describe the next step.",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, true);
  assert.equal(result.nextFocus, "Suspension and steering");
});


test("scope fallback asks a concrete diagnostic and resolution scenario", () => {
  const result = enforceSelectedAssessmentScope({
    previousState,
    currentFocus: "engine diagnostics",
    nextFocus: "brakes",
    nextQuestion: "Describe your specialist decision.",
    proposedStateUpdate: { skill_updates: [] }
  });

  assert.equal(result.blocked, true);
  assert.match(result.nextQuestion, /unexpected problem occurs/i);
  assert.match(result.nextQuestion, /find its cause, fix it, and verify/i);
  assert.doesNotMatch(result.nextQuestion, /what decision/i);
});
