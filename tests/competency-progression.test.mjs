import test from "node:test";
import assert from "node:assert/strict";
import {
  createCompetencyPlan,
  normalizeCompetencyPlan,
  startCompetency,
  applyCompetencyOutcome,
  selectNextCompetency,
  reopenCompetency
} from "../src/competency-progression.mjs";

const basePlan = () => createCompetencyPlan([
  {
    id: "diagnosis",
    name: "Fault diagnosis",
    priority: 90,
    required_dimensions: ["reasoning", "practical"],
    applicable_dimensions: ["theory", "reasoning", "practical", "responsibility"]
  },
  {
    id: "team_leadership",
    name: "Team leadership",
    priority: 70,
    required_dimensions: ["responsibility"],
    applicable_dimensions: ["reasoning", "responsibility"]
  }
]);

test("does not close a competency until required evidence dimensions are present", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "assessed",
    intent: "answer",
    decision: "close",
    evidence_dimensions: ["reasoning"],
    turn_index: 2
  });
  const diagnosis = plan.items.find(item => item.id === "diagnosis");
  assert.equal(diagnosis.status, "parked");
  assert.match(diagnosis.parked_reason, /required evidence dimensions are missing/);
});

test("closes a competency only after an explicit close decision and complete coverage", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "assessed",
    intent: "answer",
    decision: "close",
    evidence_dimensions: ["reasoning", "practical"],
    close_reason: "Candidate explained diagnosis and direct execution.",
    turn_index: 2
  });
  const diagnosis = plan.items.find(item => item.id === "diagnosis");
  assert.equal(diagnosis.status, "closed");
  assert.equal(diagnosis.closed_at_turn, 2);
});

test("moves to a different competency after a sufficient assessment", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "assessed",
    intent: "answer",
    decision: "close",
    evidence_dimensions: ["reasoning", "practical"],
    turn_index: 2
  });
  assert.deepEqual(selectNextCompetency(plan), {
    id: "team_leadership",
    name: "Team leadership",
    status: "not_started"
  });
});

test("keeps a clarification on the same competency within its budget", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "needs_clarification",
    intent: "answer",
    evidence_dimensions: ["reasoning"],
    turn_index: 2
  });
  assert.equal(plan.items[0].status, "needs_clarification");
  assert.equal(plan.items[0].clarification_count, 1);
  assert.equal(selectNextCompetency(plan, { current_id: "diagnosis" }).id, "diagnosis");
  assert.equal(selectNextCompetency(plan).id, "team_leadership");
});

test("parks a competency when its clarification budget is exhausted", () => {
  let plan = createCompetencyPlan([{
    id: "fault_diagnosis",
    name: "Fault diagnosis",
    required_dimensions: ["reasoning"],
    clarification_budget: 1
  }, {
    id: "maintenance",
    name: "Maintenance",
    priority: 60,
    required_dimensions: ["practical"]
  }]);
  plan = startCompetency(plan, "fault_diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "fault_diagnosis", {
    answer_status: "needs_clarification",
    intent: "answer",
    turn_index: 2
  });
  plan = applyCompetencyOutcome(plan, "fault_diagnosis", {
    answer_status: "needs_clarification",
    intent: "answer",
    turn_index: 3
  });
  assert.equal(plan.items[0].status, "parked");
  assert.equal(selectNextCompetency(plan).id, "maintenance");
});

test("social and meta turns do not consume the question budget or close the question", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  const before = plan.items[0].questions_asked;
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "not_assessed",
    intent: "small_talk_or_greeting",
    turn_index: 2
  });
  assert.equal(plan.items[0].status, "in_progress");
  assert.equal(plan.items[0].questions_asked, before);
});

test("an explicit skip parks only the current competency and preserves evidence", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "assessed",
    intent: "answer",
    decision: "move_on",
    evidence_dimensions: ["reasoning"],
    turn_index: 2
  });
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "not_assessed",
    intent: "skip_question",
    turn_index: 3
  });
  assert.equal(plan.items[0].status, "skipped");
  assert.deepEqual(plan.items[0].evidence_dimensions, ["reasoning"]);
});

test("closed competencies cannot be selected again", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "assessed",
    intent: "answer",
    decision: "close",
    evidence_dimensions: ["reasoning", "practical"],
    turn_index: 2
  });
  assert.equal(selectNextCompetency(plan).id, "team_leadership");
});

test("reopening requires material new evidence or a material contradiction", () => {
  let plan = startCompetency(basePlan(), "diagnosis", 1);
  plan = applyCompetencyOutcome(plan, "diagnosis", {
    answer_status: "assessed",
    intent: "answer",
    decision: "close",
    evidence_dimensions: ["reasoning", "practical"],
    turn_index: 2
  });
  assert.throws(() => reopenCompetency(plan, "diagnosis", {
    reason: "I want to ask again.",
    reason_code: "routine_follow_up"
  }), /material new evidence/);
  plan = reopenCompetency(plan, "diagnosis", {
    reason: "A later statement materially conflicts with the earlier diagnosis.",
    reason_code: "material_contradiction",
    turn_index: 9
  });
  assert.equal(plan.items[0].status, "in_progress");
  assert.equal(plan.items[0].reopen_count, 1);
});

test("normalization drops malformed and duplicate competency identifiers", () => {
  const plan = normalizeCompetencyPlan({
    schema_version: 1,
    items: [
      { id: "team leadership", name: "Team leadership" },
      { id: "team_leadership", name: "Team leadership" },
      { id: "team_leadership", name: "Duplicate" },
      { id: "?", name: "Invalid" }
    ]
  });
  assert.equal(plan.items.length, 1);
  assert.equal(plan.items[0].id, "team_leadership");
});
