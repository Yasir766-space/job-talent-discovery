import test from "node:test";
import assert from "node:assert/strict";
import { applyCompetencyTurn } from "../src/competency-orchestration.mjs";

function makePlan() {
  return {
    schema_version: 1,
    current_id: "climate_control",
    items: [
      {
        id: "climate_control", name: "Climate control", status: "in_progress",
        priority: 90, required: true,
        applicable_dimensions: ["reasoning", "practical"],
        required_dimensions: ["reasoning", "practical"],
        evidence_dimensions: [], questions_asked: 1, clarification_count: 0,
        question_budget: 3, clarification_budget: 1, last_question_turn: 1,
        closed_at_turn: 0, reopen_count: 0, close_reason: "", parked_reason: "", reopen_reason: ""
      },
      {
        id: "fertigation", name: "Fertigation", status: "not_started",
        priority: 80, required: true,
        applicable_dimensions: ["reasoning", "practical"],
        required_dimensions: ["reasoning", "practical"],
        evidence_dimensions: [], questions_asked: 0, clarification_count: 0,
        question_budget: 3, clarification_budget: 1, last_question_turn: 0,
        closed_at_turn: 0, reopen_count: 0, close_reason: "", parked_reason: "", reopen_reason: ""
      }
    ]
  };
}

function makeTurn(overrides = {}) {
  const plan = makePlan();
  const state = {
    competency_plan: structuredClone(plan),
    skills: [],
    asked_questions: [{
      status: "pending",
      text: "What difficult Fertigation problem have you personally solved?",
      focus: "",
      competency_id: null
    }],
    conversation_control: { current_question_id: "q_next" }
  };
  return applyCompetencyTurn({
    state,
    existingState: { competency_plan: structuredClone(plan), last_processed_turn: 1 },
    intent: "answer",
    answerStatus: "assessed",
    decision: "move_on",
    turnIndex: 2,
    proposedCompetencyId: "fertigation",
    question: "What difficult Fertigation problem have you personally solved?",
    locale: "en",
    ...overrides
  });
}

test("candidate skip marks only the active competency skipped and advances", () => {
  const result = makeTurn({
    intent: "skip_question",
    answerStatus: "skipped",
    decision: "skip"
  });
  const climate = result.state.competency_plan.items.find(item => item.id === "climate_control");
  assert.equal(climate.status, "skipped");
  assert.equal(climate.questions_asked, 1, "a deliberate skip must not increment the question count");
  assert.equal(result.selectedCompetency.id, "fertigation");
  assert.equal(result.state.asked_questions[0].competency_id, "fertigation");
});

test("I do not know parks the active competency without inventing evidence and advances", () => {
  const result = makeTurn({
    intent: "say_does_not_know",
    answerStatus: "not_assessed",
    decision: "move_on"
  });
  const climate = result.state.competency_plan.items.find(item => item.id === "climate_control");
  assert.equal(climate.status, "parked");
  assert.deepEqual(climate.evidence_dimensions, []);
  assert.equal(result.selectedCompetency.id, "fertigation");
  assert.equal(result.state.asked_questions[0].competency_id, "fertigation");
});

test("a clarification keeps the same competency active and binds the pending question to it", () => {
  const result = makeTurn({
    answerStatus: "needs_clarification",
    decision: "clarify",
    proposedCompetencyId: "climate_control",
    question: "Could you clarify the Climate control reading?"
  });
  assert.equal(result.selectedCompetency.id, "climate_control");
  assert.equal(result.state.competency_plan.current_id, "climate_control");
  assert.equal(result.state.competency_plan.items[0].status, "needs_clarification");
  assert.equal(result.state.asked_questions[0].competency_id, "climate_control");
});

test("a completed competency cannot be selected again during normal progression", () => {
  const plan = makePlan();
  plan.items[0].status = "closed";
  plan.items[0].evidence_dimensions = ["reasoning", "practical"];
  plan.current_id = null;
  const state = {
    competency_plan: plan,
    skills: [],
    asked_questions: [{
      status: "pending",
      text: "What difficult Fertigation problem have you personally solved?",
      competency_id: null
    }],
    conversation_control: { current_question_id: "q_next" }
  };
  const result = applyCompetencyTurn({
    state,
    existingState: { competency_plan: plan, last_processed_turn: 1 },
    intent: "small_talk_or_greeting",
    answerStatus: "not_assessed",
    decision: "move_on",
    turnIndex: 2,
    proposedCompetencyId: "fertigation",
    question: "What difficult Fertigation problem have you personally solved?",
    locale: "en"
  });
  assert.equal(result.selectedCompetency.id, "fertigation");
  assert.equal(result.state.competency_plan.items[0].status, "closed");
});


test("sufficient verified evidence closes the active skill and advances to an untouched skill", () => {
  const plan = makePlan();
  const state = {
    competency_plan: structuredClone(plan),
    skills: [{
      skill_key: "climate_control",
      dimensions: {
        reasoning: { evidence: [{ quote: "I diagnosed the temperature-control failure", turn_index: 2 }] },
        practical: { evidence: [{ quote: "I recalibrated the controller and verified recovery", turn_index: 2 }] }
      }
    }],
    asked_questions: [{
      status: "pending",
      text: "How do you manage Fertigation?",
      focus: "",
      competency_id: null
    }],
    conversation_control: { current_question_id: "q_next" }
  };
  const result = applyCompetencyTurn({
    state,
    existingState: { competency_plan: structuredClone(plan), last_processed_turn: 1 },
    intent: "answer",
    answerStatus: "assessed",
    decision: "close",
    turnIndex: 2,
    proposedCompetencyId: "fertigation",
    question: "How do you manage Fertigation?",
    locale: "en"
  });
  assert.equal(result.state.competency_plan.items.find(item => item.id === "climate_control").status, "closed");
  assert.equal(result.state.competency_plan.current_id, "fertigation");
  assert.equal(result.selectedCompetency.id, "fertigation");
  assert.equal(result.state.asked_questions[0].competency_id, "fertigation");
});

test("insufficient evidence parks the current skill and does not immediately repeat it", () => {
  const plan = makePlan();
  const state = {
    competency_plan: structuredClone(plan),
    skills: [{
      skill_key: "climate_control",
      dimensions: {
        reasoning: { evidence: [{ quote: "I would inspect the controller", turn_index: 2 }] }
      }
    }],
    asked_questions: [{
      status: "pending",
      text: "How do you manage Fertigation?",
      focus: "",
      competency_id: null
    }],
    conversation_control: { current_question_id: "q_next" }
  };
  const result = applyCompetencyTurn({
    state,
    existingState: { competency_plan: structuredClone(plan), last_processed_turn: 1 },
    intent: "answer",
    answerStatus: "assessed",
    decision: "close",
    turnIndex: 2,
    proposedCompetencyId: "fertigation",
    question: "How do you manage Fertigation?",
    locale: "en"
  });
  const climate = result.state.competency_plan.items.find(item => item.id === "climate_control");
  assert.equal(climate.status, "parked");
  assert.deepEqual(climate.evidence_dimensions, ["reasoning"]);
  assert.equal(result.selectedCompetency.id, "fertigation");
  assert.equal(result.state.competency_plan.current_id, "fertigation");
  assert.equal(result.state.asked_questions[0].competency_id, "fertigation");
});
