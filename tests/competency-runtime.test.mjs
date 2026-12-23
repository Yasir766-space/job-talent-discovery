import test from "node:test";
import assert from "node:assert/strict";
import {
  bindCompetencyQuestion,
  deriveVerifiedEvidenceDimensions,
  mergeCompetencyPlan,
  progressCompetencyPlan
} from "../src/competency-runtime.mjs";

const proposed = [
  { id: "climate_control", name: "Climate control", priority: 90, required_dimensions: ["theory", "reasoning"] },
  { id: "fertigation", name: "Fertigation", priority: 80, required_dimensions: ["practical"] }
];

test("model metadata cannot reset lifecycle status, counters, evidence, or current selection", () => {
  const existing = {
    schema_version: 1,
    current_id: "climate_control",
    items: [{
      id: "climate_control", name: "Climate control", status: "closed",
      priority: 10, required: true, applicable_dimensions: ["theory"],
      required_dimensions: ["theory"], evidence_dimensions: ["theory"],
      questions_asked: 2, clarification_count: 1, question_budget: 3,
      clarification_budget: 1, last_question_turn: 4, closed_at_turn: 4,
      reopen_count: 0, close_reason: "Evidence gathered", parked_reason: "", reopen_reason: ""
    }]
  };
  const merged = mergeCompetencyPlan(existing, [
    { ...proposed[0], status: "in_progress", questions_asked: 0, evidence_dimensions: [] },
    proposed[1]
  ]);
  const climate = merged.items.find(item => item.id === "climate_control");
  assert.equal(climate.status, "closed");
  assert.equal(climate.questions_asked, 2);
  assert.deepEqual(climate.evidence_dimensions, ["theory"]);
  assert.equal(merged.current_id, null);
  assert.equal(merged.items.length, 2);
});

test("invalid proposed competency IDs are ignored", () => {
  const merged = mergeCompetencyPlan(null, [
    { id: "valid_skill", name: "Valid skill" },
    { id: "../bad", name: "Invalid" }
  ]);
  assert.deepEqual(merged.items.map(item => item.id), ["valid_skill"]);
});

test("only stored exact-quote evidence with a turn index contributes dimensions", () => {
  const dimensions = deriveVerifiedEvidenceDimensions([
    { dimensions: {
      theory: { evidence: [{ quote: "I know the principle", turn_index: 2 }] },
      reasoning: { evidence: [{ quote: "", turn_index: 2 }] },
      practical: { evidence: [{ quote: "I did it", turn_index: 0 }] },
      responsibility: { evidence: [] }
    } }
  ]);
  assert.deepEqual(dimensions, ["theory"]);
});

test("clarification retains the active competency", () => {
  const plan = mergeCompetencyPlan(null, proposed);
  const started = {
    ...plan,
    current_id: "climate_control",
    items: plan.items.map(item => item.id === "climate_control" ? { ...item, status: "in_progress" } : item)
  };
  const result = progressCompetencyPlan(started, {
    answer_status: "needs_clarification",
    decision: "clarify",
    turn_index: 3,
    verified_evidence_dimensions: []
  });
  assert.equal(result.plan.current_id, "climate_control");
  assert.equal(result.current.status, "needs_clarification");
  assert.equal(result.next.id, "climate_control");
});

test("a completed competency advances to the next unstarted competency", () => {
  const plan = mergeCompetencyPlan(null, proposed);
  const started = {
    ...plan,
    current_id: "climate_control",
    items: plan.items.map(item => item.id === "climate_control" ? { ...item, status: "in_progress" } : item)
  };
  const result = progressCompetencyPlan(started, {
    answer_status: "assessed",
    decision: "close",
    turn_index: 5,
    verified_evidence_dimensions: ["theory", "reasoning"]
  });
  assert.equal(result.plan.items.find(item => item.id === "climate_control").status, "closed");
  assert.equal(result.plan.current_id, "fertigation");
  assert.equal(result.current.id, "fertigation");
});

test("a model-requested close without required evidence cannot close a competency", () => {
  const plan = mergeCompetencyPlan(null, proposed);
  const started = {
    ...plan,
    current_id: "climate_control",
    items: plan.items.map(item => item.id === "climate_control" ? { ...item, status: "in_progress" } : item)
  };
  const result = progressCompetencyPlan(started, {
    answer_status: "assessed",
    decision: "close",
    turn_index: 6,
    verified_evidence_dimensions: ["theory"]
  });
  assert.notEqual(result.plan.items.find(item => item.id === "climate_control").status, "closed");
  assert.equal(result.plan.current_id, "fertigation");
});

test("question binding replaces a question aimed at the wrong competency", () => {
  const result = bindCompetencyQuestion({
    question: "Can you explain the same climate-control issue again?",
    proposedCompetencyId: "climate_control",
    selectedCompetency: { id: "fertigation", name: "Fertigation" },
    locale: "fa-IR"
  });
  assert.equal(result.matched, false);
  assert.match(result.question, /Fertigation/);
  assert.match(result.question, /تصمیم یا اقدام عملی انجام می‌دهید/);
});

test("question binding preserves a question explicitly targeted at the selected competency", () => {
  const question = "How do you diagnose an imbalance in Fertigation?";
  const result = bindCompetencyQuestion({
    question,
    proposedCompetencyId: "fertigation",
    selectedCompetency: { id: "fertigation", name: "Fertigation" },
    locale: "en"
  });
  assert.equal(result.matched, true);
  assert.equal(result.question, question);
});


test("question binding accepts a competency-specific localized alias without requiring the canonical name", () => {
  const question = "در زمینه کنترل دما و رطوبت گلخانه، یک مشکل مهم را چگونه تشخیص می‌دهید؟";
  const result = bindCompetencyQuestion({
    question,
    proposedCompetencyId: "climate_control",
    selectedCompetency: {
      id: "climate_control",
      name: "Climate control",
      aliases: ["کنترل دما و رطوبت گلخانه", "greenhouse temperature and humidity"]
    },
    locale: "fa-IR"
  });
  assert.equal(result.matched, true);
  assert.equal(result.question, question);
});

test("question binding uses the selected competency focus when replacing a mismatched question", () => {
  const result = bindCompetencyQuestion({
    question: "How do you manage irrigation?",
    proposedCompetencyId: "climate_control",
    selectedCompetency: {
      id: "climate_control",
      name: "Climate control",
      question_focus: "a sudden midday temperature spike despite stable outside weather"
    },
    locale: "en"
  });
  assert.equal(result.matched, false);
  assert.match(result.question, /sudden midday temperature spike/);
});

test("marks the plan complete after the final required competency closes", () => {
  const plan = mergeCompetencyPlan(null, [
    { id: "final_skill", name: "Final skill", priority: 100, required_dimensions: ["reasoning"] }
  ]);
  const started = {
    ...plan,
    current_id: "final_skill",
    items: plan.items.map(item => ({ ...item, status: "in_progress" }))
  };
  const result = progressCompetencyPlan(started, {
    answer_status: "assessed",
    decision: "close",
    turn_index: 9,
    verified_evidence_dimensions: ["reasoning"]
  });
  assert.equal(result.completed, true);
  assert.equal(result.plan.current_id, null);
  assert.equal(result.next, null);
});


test("matching competency ID is insufficient when question text targets another competency", () => {
  const result = bindCompetencyQuestion({
    question: "Can you explain the climate-control issue again?",
    proposedCompetencyId: "fertigation",
    selectedCompetency: { id: "fertigation", name: "Fertigation" },
    locale: "en"
  });
  assert.equal(result.matched, false);
  assert.equal(result.reason, "question_text_not_grounded");
  assert.match(result.question, /Fertigation/);
});

test("a plan with parked or skipped required competencies is incomplete, not complete", () => {
  const plan = mergeCompetencyPlan(null, [
    { id: "required_skill", name: "Required skill", required_dimensions: ["reasoning"] }
  ]);
  const started = {
    ...plan,
    current_id: null,
    items: plan.items.map(item => ({ ...item, status: "parked", questions_asked: item.question_budget }))
  };
  const result = progressCompetencyPlan(started, {
    intent: "small_talk_or_greeting",
    answer_status: "not_assessed",
    turn_index: 10
  });
  assert.equal(result.completed, false);
  assert.equal(result.incomplete, true);
  assert.equal(result.completion_status, "incomplete");
});
