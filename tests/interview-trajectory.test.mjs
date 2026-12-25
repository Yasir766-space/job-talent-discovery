import test from "node:test";
import assert from "node:assert/strict";
import {
  appendAssessmentTrajectory,
  normalizeAssessmentTrajectory,
  summarizeAssessmentTrajectory
} from "../src/interview-trajectory.mjs";

function turn(turn_index, focus, overrides = {}) {
  return {
    turn_index,
    focus,
    question_type: "diagnosis_reasoning",
    status: "assessed",
    concern_type: "none",
    score: 90,
    confidence: 0.9,
    audit_status: "pass",
    ...overrides
  };
}

test("one early technical concern remains a local signal, not a whole-profile verdict", () => {
  const state = appendAssessmentTrajectory({}, turn(1, "front_suspension", {
    status: "needs_clarification",
    concern_type: "technical_error",
    score: null,
    audit_status: "not_assessed"
  }));
  const summary = summarizeAssessmentTrajectory(state.assessment_trajectory);
  assert.equal(summary.total_assessed_answers, 0);
  assert.equal(summary.technical_concerns, 1);
  assert.equal(summary.by_competency.length, 1);
  assert.equal(summary.by_competency[0].focus, "front_suspension");
  assert.equal(summary.by_competency[0].clarification_turns, 1);
});

test("one isolated concern after many sound answers is distinguishable from a repeated pattern", () => {
  let state = {};
  for (let i = 1; i <= 19; i += 1) {
    state = appendAssessmentTrajectory(state, turn(i, i % 2 ? "engine_diagnosis" : "electrical_system"));
  }
  state = appendAssessmentTrajectory(state, turn(20, "front_suspension", {
    status: "needs_clarification",
    concern_type: "technical_error",
    score: null,
    audit_status: "not_assessed"
  }));
  const summary = summarizeAssessmentTrajectory(state.assessment_trajectory);
  assert.equal(summary.total_assessed_answers, 19);
  assert.equal(summary.technical_concerns, 1);
  assert.equal(summary.by_competency.find(item => item.focus === "front_suspension").technical_concerns, 1);
  assert.equal(summary.by_competency.find(item => item.focus === "engine_diagnosis").technical_concerns, 0);
});

test("repeated concerns remain visible within the same competency", () => {
  let state = {};
  state = appendAssessmentTrajectory(state, turn(1, "engine_timing", {
    status: "needs_clarification",
    concern_type: "technical_error",
    score: null
  }));
  state = appendAssessmentTrajectory(state, turn(2, "engine_timing", {
    status: "needs_clarification",
    concern_type: "contradiction",
    score: null
  }));
  const summary = summarizeAssessmentTrajectory(state.assessment_trajectory);
  assert.equal(summary.by_competency[0].technical_concerns, 2);
  assert.equal(summary.by_competency[0].clarification_turns, 2);
});

test("role responsibility inventory is excluded even if a model mistakenly labels it assessed", () => {
  const state = appendAssessmentTrajectory({}, turn(1, "role_responsibilities", {
    question_type: "responsibility",
    status: "assessed"
  }));
  assert.equal(normalizeAssessmentTrajectory(state.assessment_trajectory).turns.length, 0);
});

test("context-only, guide and other not-assessed turns do not dilute the assessment pattern", () => {
  const state = appendAssessmentTrajectory({}, turn(1, "role_responsibilities", {
    status: "not_assessed"
  }));
  assert.equal(normalizeAssessmentTrajectory(state.assessment_trajectory).turns.length, 0);
});

test("replayed turn indices replace the old event instead of double-counting", () => {
  let state = appendAssessmentTrajectory({}, turn(1, "engine_diagnosis"));
  state = appendAssessmentTrajectory(state, turn(1, "engine_diagnosis", {
    status: "needs_clarification",
    concern_type: "technical_error",
    score: null
  }));
  const summary = summarizeAssessmentTrajectory(state.assessment_trajectory);
  assert.equal(state.assessment_trajectory.turns.length, 1);
  assert.equal(summary.total_assessed_answers, 0);
  assert.equal(summary.technical_concerns, 1);
});

test("trajectory is bounded and rejects malformed records", () => {
  const raw = { turns: Array.from({ length: 70 }, (_, i) => turn(i + 1, "skill")) };
  const normalized = normalizeAssessmentTrajectory(raw);
  assert.equal(normalized.turns.length, 60);
  assert.equal(normalized.turns[0].turn_index, 11);
  assert.equal(normalizeAssessmentTrajectory({ turns: [{ turn_index: 0, status: "assessed" }] }).turns.length, 0);
});
