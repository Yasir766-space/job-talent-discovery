import test from "node:test";
import assert from "node:assert/strict";
import { applyCompetencyTurn } from "../src/competency-orchestration.mjs";

const basePlan = () => ({
  schema_version: 1,
  current_id: "climate_control",
  items: [
    {
      id: "climate_control", name: "Climate control", required: true,
      status: "in_progress", priority: 90, applicable_dimensions: ["reasoning"],
      required_dimensions: ["reasoning"], evidence_dimensions: [], questions_asked: 0,
      clarification_count: 0, question_budget: 3, clarification_budget: 1,
      last_question_turn: 1, closed_at_turn: 0, reopen_count: 0,
      close_reason: "", parked_reason: "", reopen_reason: ""
    },
    {
      id: "fertigation", name: "Fertigation", required: true,
      status: "not_started", priority: 80, applicable_dimensions: ["practical"],
      required_dimensions: ["practical"], evidence_dimensions: [], questions_asked: 0,
      clarification_count: 0, question_budget: 3, clarification_budget: 1,
      last_question_turn: 0, closed_at_turn: 0, reopen_count: 0,
      close_reason: "", parked_reason: "", reopen_reason: ""
    }
  ]
});

const makeState = (plan = basePlan()) => ({
  schema_version: 1,
  last_processed_turn: 1,
  competency_plan: plan,
  skills: [{ skill_key: "climate_control", dimensions: {
    reasoning: { evidence: [{ quote: "I diagnosed the humidity imbalance.", turn_index: 2 }] }
  }}],
  asked_questions: [{ question_id: "q_2", text: "How did you assess climate control?", status: "pending", competency_id: "climate_control", focus: "Climate control" }],
  conversation_control: { current_question_id: "q_2" }
});

test("Worker orchestration closes a fully evidenced competency and advances to a different one", () => {
  const state = makeState();
  const result = applyCompetencyTurn({
    state, existingState: { last_processed_turn: 1, competency_plan: basePlan() },
    intent: "answer", answerStatus: "assessed", decision: "close", turnIndex: 2,
    proposedCompetencyId: "fertigation",
    question: "How do you manage Fertigation?",
    locale: "en"
  });
  assert.equal(result.state.competency_plan.items[0].status, "closed");
  assert.equal(result.state.competency_plan.current_id, "fertigation");
  assert.equal(result.state.asked_questions[0].competency_id, "fertigation");
  assert.match(result.state.asked_questions[0].text, /Fertigation/);
  assert.equal(result.completed, false);
});

test("Worker orchestration keeps the same competency for a genuine clarification", () => {
  const state = makeState();
  const result = applyCompetencyTurn({
    state, existingState: { last_processed_turn: 1, competency_plan: basePlan() },
    intent: "answer", answerStatus: "needs_clarification", decision: "clarify", turnIndex: 2,
    proposedCompetencyId: "climate_control",
    question: "Could you clarify your reasoning about Climate control?",
    locale: "en"
  });
  assert.equal(result.state.competency_plan.current_id, "climate_control");
  assert.equal(result.state.competency_plan.items[0].status, "needs_clarification");
  assert.equal(result.selectedCompetency.id, "climate_control");
});

test("role correction resets role plan and pending bindings but preserves skill evidence", () => {
  const state = makeState();
  const originalSkills = structuredClone(state.skills);
  const result = applyCompetencyTurn({
    state, existingState: { last_processed_turn: 1, competency_plan: basePlan() },
    intent: "change_professional_direction", answerStatus: "not_assessed", turnIndex: 2
  });
  assert.equal(result.reset, true);
  assert.deepEqual(result.state.competency_plan.items, []);
  assert.equal(result.state.competency_plan.current_id, null);
  assert.equal(result.state.asked_questions[0].competency_id, null);
  assert.deepEqual(result.state.skills, originalSkills);
});

test("a matching competency ID cannot smuggle a question about another topic", () => {
  const state = makeState();
  state.competency_plan.current_id = "fertigation";
  state.competency_plan.items[0].status = "closed";
  state.competency_plan.items[1].status = "in_progress";
  state.asked_questions[0].competency_id = "fertigation";
  const result = applyCompetencyTurn({
    state, existingState: { last_processed_turn: 1, competency_plan: state.competency_plan },
    intent: "answer", answerStatus: "needs_clarification", decision: "clarify", turnIndex: 2,
    proposedCompetencyId: "fertigation",
    question: "Can you explain the climate-control issue again?",
    locale: "en"
  });
  assert.match(result.state.asked_questions[0].text, /Fertigation/);
  assert.doesNotMatch(result.state.asked_questions[0].text, /climate-control issue/i);
});

test("exhausted or skipped required competencies end as incomplete, not complete", () => {
  const plan = {
    schema_version: 1, current_id: null,
    items: basePlan().items.map(item => ({ ...item, status: "skipped" }))
  };
  const state = makeState(plan);
  const result = applyCompetencyTurn({
    state, existingState: { last_processed_turn: 1, competency_plan: plan },
    intent: "small_talk_or_greeting", answerStatus: "not_assessed", decision: "move_on", turnIndex: 2,
    proposedCompetencyId: "climate_control", question: "What about Fertigation?", locale: "en"
  });
  assert.equal(result.completed, false);
  assert.equal(result.incomplete, true);
  assert.equal(result.completionStatus, "incomplete");
  assert.equal(result.state.asked_questions.length, 0);
});

test("a fully closed required plan is reported complete", () => {
  const plan = {
    schema_version: 1, current_id: "climate_control",
    items: [{ ...basePlan().items[0], status: "in_progress" }]
  };
  const state = makeState(plan);
  state.skills[0].dimensions.reasoning.evidence = [{ quote: "I diagnosed it.", turn_index: 2 }];
  const result = applyCompetencyTurn({
    state, existingState: { last_processed_turn: 1, competency_plan: plan },
    intent: "answer", answerStatus: "assessed", decision: "close", turnIndex: 2,
    proposedCompetencyId: "climate_control", question: "How do you reason about Climate control?", locale: "en"
  });
  assert.equal(result.completed, true);
  assert.equal(result.incomplete, false);
  assert.equal(result.completionStatus, "complete");
});

test("duplicate turns do not advance lifecycle counters twice", () => {
  const state = makeState();
  const result = applyCompetencyTurn({
    state, existingState: { last_processed_turn: 2, competency_plan: basePlan() },
    intent: "answer", answerStatus: "assessed", decision: "close", turnIndex: 2,
    proposedCompetencyId: "climate_control", question: "How do you manage Climate control?", locale: "en"
  });
  assert.equal(result.completionStatus, "unchanged");
  assert.equal(result.state.competency_plan.items[0].questions_asked, 0);
});
