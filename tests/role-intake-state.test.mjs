import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmptyInterviewState,
  mergeInterviewState,
  normalizeInterviewState
} from "../src/interview-state.mjs";

test("persists the responsibility inventory before accepting a later selection", () => {
  const first = mergeInterviewState(createEmptyInterviewState(), {
    role_intake: {
      selection_status: "unclear",
      inventory: [
        { id: "engine_diagnostics", label: "Engine diagnostics" },
        { id: "suspension", label: "Suspension" }
      ]
    }
  }, {
    history: [{ role: "user", content: "I work as an automotive mechanic." }],
    answerStatus: "not_assessed",
    turnIndex: 1,
    assistantReply: "Which responsibilities do you handle?"
  });

  const second = mergeInterviewState(first, {
    role_intake: {
      selection_status: "selected",
      selected_responsibility_ids: ["engine_diagnostics", "suspension", "electrical_systems"]
    },
    job_analysis: {
      role_title: "Automotive mechanic",
      competencies: [
        { skill_key: "engine_diagnostics", skill_name: "Engine diagnostics", responsibility_id: "engine_diagnostics" },
        { skill_key: "suspension", skill_name: "Suspension", responsibility_id: "suspension" },
        { skill_key: "electrical_systems", skill_name: "Electrical systems", responsibility_id: "electrical_systems" }
      ]
    }
  }, {
    history: [
      { role: "user", content: "I work as an automotive mechanic." },
      { role: "assistant", content: "Which responsibilities do you handle?" },
      { role: "user", content: "I select engine diagnostics and suspension." }
    ],
    answerStatus: "not_assessed",
    turnIndex: 2,
    assistantReply: "Are you ready to begin the assessment?"
  });

  assert.deepEqual(second.role_intake.selected_responsibility_ids, ["engine_diagnostics", "suspension"]);
  assert.deepEqual(second.job_analysis.competencies.map(item => item.skill_key), ["engine_diagnostics", "suspension"]);
});

test("does not allow the model to create and select an inventory item in the same turn", () => {
  const state = mergeInterviewState(createEmptyInterviewState(), {
    role_intake: {
      selection_status: "selected",
      inventory: [{ id: "engine_diagnostics", label: "Engine diagnostics" }],
      selected_responsibility_ids: ["engine_diagnostics"]
    },
    job_analysis: {
      competencies: [
        { skill_key: "engine_diagnostics", skill_name: "Engine diagnostics", responsibility_id: "engine_diagnostics" }
      ]
    }
  }, {
    history: [{ role: "user", content: "I select engine diagnostics." }],
    answerStatus: "not_assessed",
    turnIndex: 1,
    assistantReply: "Are you ready?"
  });

  assert.equal(state.role_intake.selection_status, "unclear");
  assert.deepEqual(state.role_intake.inventory, []);
  assert.deepEqual(state.role_intake.selected_responsibility_ids, []);
  assert.deepEqual(state.job_analysis.competencies, []);
});

test("candidate-described responsibilities become explicitly selected custom inventory items", () => {
  const quote = "I personally design and adjust the fertigation formula.";
  const state = mergeInterviewState(createEmptyInterviewState(), {
    context_updates: [{
      field: "responsibilities",
      value: "Fertigation and nutrient formula",
      evidence_quote: quote
    }],
    job_analysis: {
      competencies: [{
        skill_key: "fertigation_design",
        skill_name: "Fertigation design",
        responsibility_id: "custom_fertigation_and_nutrient_formula"
      }]
    }
  }, {
    history: [{ role: "user", content: quote }],
    answerStatus: "not_assessed",
    turnIndex: 1,
    assistantReply: "Do you want to begin specialist assessment?"
  });

  assert.equal(state.role_intake.selection_status, "selected");
  assert.deepEqual(state.role_intake.selected_responsibility_ids, ["custom_fertigation_and_nutrient_formula"]);
  assert.equal(state.job_analysis.competencies.length, 1);
});

test("restores pre-inventory sessions without discarding their already-active competency map", () => {
  const restored = normalizeInterviewState({
    schema_version: 1,
    phase: "specialist_exploration",
    job_analysis: {
      role_title: "Greenhouse manager",
      competencies: [{
        skill_key: "crop_steering",
        skill_name: "Crop steering",
        why_it_matters: "Production control",
        coverage_status: "partial"
      }]
    },
    candidate_context: {
      responsibilities: []
    }
  });

  assert.equal(restored.role_intake.selection_status, "selected");
  assert.deepEqual(restored.role_intake.selected_responsibility_ids, ["legacy_role_scope"]);
  assert.equal(restored.job_analysis.competencies[0].responsibility_id, "legacy_role_scope");
});

test("migrates candidate-described responsibilities when a partial role-intake record already exists", () => {
  const restored = normalizeInterviewState({
    schema_version: 1,
    role_intake: { selection_status: "unclear", inventory: [] },
    candidate_context: {
      responsibilities: [{
        value: "Fertigation design",
        evidence_quote: "I personally design the nutrient formula.",
        turn_index: 2
      }]
    },
    job_analysis: {
      role_title: "Greenhouse manager",
      competencies: [{
        skill_key: "fertigation_design",
        skill_name: "Fertigation design",
        coverage_status: "partial"
      }]
    }
  });

  assert.equal(restored.role_intake.selection_status, "selected");
  assert.deepEqual(restored.role_intake.selected_responsibility_ids, ["custom_fertigation_design"]);
  assert.equal(restored.job_analysis.competencies.length, 1);
  assert.equal(restored.job_analysis.competencies[0].responsibility_id, "custom_fertigation_design");
});

test("changing the profession clears the previous responsibility authorization", () => {
  const selected = mergeInterviewState(createEmptyInterviewState(), {
    role_intake: {
      selection_status: "unclear",
      inventory: [{ id: "engine_diagnostics", label: "Engine diagnostics" }]
    }
  }, {
    history: [{ role: "user", content: "I am a mechanic." }],
    answerStatus: "not_assessed",
    turnIndex: 1,
    assistantReply: "Which responsibilities?"
  });
  const chosen = mergeInterviewState(selected, {
    role_intake: {
      selection_status: "selected",
      selected_responsibility_ids: ["engine_diagnostics"]
    }
  }, {
    history: [
      { role: "user", content: "I am a mechanic." },
      { role: "assistant", content: "Which responsibilities?" },
      { role: "user", content: "Engine diagnostics." }
    ],
    answerStatus: "not_assessed",
    turnIndex: 2,
    assistantReply: "Are you ready?"
  });
  const reset = mergeInterviewState(chosen, {
    job_analysis: { reset_competencies: true, role_title: "Greenhouse manager", competencies: [] }
  }, {
    history: [
      { role: "user", content: "I am a mechanic." },
      { role: "assistant", content: "Which responsibilities?" },
      { role: "user", content: "Engine diagnostics." },
      { role: "assistant", content: "Are you ready?" },
      { role: "user", content: "I actually work as a greenhouse manager." }
    ],
    answerStatus: "not_assessed",
    turnIndex: 3,
    assistantReply: "Which greenhouse responsibilities do you handle?"
  });

  assert.equal(reset.role_intake.selection_status, "none");
  assert.deepEqual(reset.role_intake.selected_responsibility_ids, []);
});
