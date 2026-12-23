import test from "node:test";
import assert from "node:assert/strict";
import { normalizeInterviewDecision } from "../src/interview-decision-normalizer.mjs";

test("preserves a valid explicit decision", () => {
  const result = normalizeInterviewDecision({
    decision: { action: "continue", next_focus: "fertigation", reason_summary: "Explore irrigation decisions." },
    status: "assessed"
  });
  assert.equal(result.action, "continue");
  assert.equal(result.nextFocus, "fertigation");
  assert.equal(result.recovered, false);
});

test("normalizes safe equivalent action labels", () => {
  const result = normalizeInterviewDecision({
    decision: { action: "move_on" },
    status: "assessed",
    fallbackNextFocus: "next_competency"
  });
  assert.equal(result.action, "continue");
  assert.equal(result.nextFocus, "next_competency");
  assert.equal(result.acceptedAlias, true);
});

test("recovers a missing action for an assessed answer without inventing evidence", () => {
  const result = normalizeInterviewDecision({
    decision: {},
    status: "assessed",
    questionType: "specialist",
    fallbackNextFocus: "next_relevant_competency"
  });
  assert.equal(result.action, "specialist_question");
  assert.equal(result.nextFocus, "next_relevant_competency");
  assert.equal(result.recovered, true);
});

test("recovers clarification as a hold decision", () => {
  const result = normalizeInterviewDecision({
    decision: null,
    status: "needs_clarification"
  });
  assert.equal(result.action, "clarify");
  assert.equal(result.nextFocus, "");
  assert.equal(result.recovered, true);
});

test("fails closed for an ordinary unassessed answer with no decision", () => {
  const result = normalizeInterviewDecision({
    decision: {},
    status: "not_assessed",
    candidateIntent: "answer"
  });
  assert.equal(result.action, "");
  assert.equal(result.recovered, false);
});

test("does not turn unknown actions into a positive decision", () => {
  const result = normalizeInterviewDecision({
    decision: { action: "approve_candidate" },
    status: "not_assessed",
    candidateIntent: "answer"
  });
  assert.equal(result.action, "");
});
