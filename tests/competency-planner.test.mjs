import test from "node:test";
import assert from "node:assert/strict";
import { collectResponsibilityEvidence, validateCompetencyPlanProposal } from "../src/competency-planner.mjs";

const history = [
  { role: "user", content: "I manage climate and VPD decisions." },
  { role: "user", content: "I control irrigation and fertigation." },
  { role: "user", content: "I supervise the production team." }
];
const state = {
  candidate_context: {
    responsibilities: [
      { value: "Climate and VPD", evidence_quote: "I manage climate and VPD decisions." },
      { value: "Irrigation and fertigation", evidence_quote: "I control irrigation and fertigation." },
      { value: "Team management", evidence_quote: "I supervise the production team." }
    ]
  }
};

test("a single item cannot cover three independently evidenced responsibilities", () => {
  const evidence = collectResponsibilityEvidence(state, history);
  const result = validateCompetencyPlanProposal([
    { id: "climate", name: "Climate management", source_quote: evidence[0].quote }
  ], evidence);
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("insufficient_competency_coverage"));
});

test("one genuinely supported responsibility does not force unrelated competencies", () => {
  const one = { candidate_context: { responsibilities: [state.candidate_context.responsibilities[0]] } };
  const evidence = collectResponsibilityEvidence(one, history);
  const result = validateCompetencyPlanProposal([
    { id: "climate", name: "Climate management", source_quote: evidence[0].quote }
  ], evidence);
  assert.equal(result.valid, true);
  assert.equal(result.required_count, 1);
});

test("every plan item must cite an exact candidate statement and each source is used once", () => {
  const evidence = collectResponsibilityEvidence(state, history);
  const result = validateCompetencyPlanProposal([
    { id: "climate", name: "Climate management", source_quote: evidence[0].quote },
    { id: "climate_more", name: "Climate and VPD decisions", source_quote: evidence[0].quote },
    { id: "team", name: "Team management", source_quote: "I manage all the workers." }
  ], evidence);
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("duplicate_responsibility_coverage"));
  assert.ok(result.errors.includes("competency_source_quote_not_grounded"));
});

test("responsibility evidence not present in candidate history is ignored", () => {
  const evidence = collectResponsibilityEvidence({
    candidate_context: {
      responsibilities: [{ value: "Export management", evidence_quote: "I manage exports." }]
    }
  }, history);
  assert.deepEqual(evidence, []);
});

test("semantically repeated responsibility statements do not inflate coverage", () => {
  const repeated = {
    candidate_context: {
      responsibilities: [
        { value: "I manage climate and VPD decisions", evidence_quote: "I manage climate and VPD decisions.", turn_index: 1 },
        { value: "I make decisions about VPD and climate management", evidence_quote: "I make decisions about VPD and climate management.", turn_index: 2 }
      ]
    }
  };
  const repeatedHistory = [
    { role: "user", content: "I manage climate and VPD decisions." },
    { role: "user", content: "I make decisions about VPD and climate management." }
  ];
  const evidence = collectResponsibilityEvidence(repeated, repeatedHistory);
  const result = validateCompetencyPlanProposal([
    { id: "climate_a", name: "Climate control", source_quote: evidence[0].quote },
    { id: "climate_b", name: "VPD management", source_quote: evidence[1].quote }
  ], evidence);
  assert.equal(result.valid, true);
  assert.equal(result.required_count, 1);
  assert.equal(result.items.length, 1);
  assert.ok(result.errors.includes("duplicate_responsibility_coverage"));
});
