import test from "node:test";
import assert from "node:assert/strict";
import { buildSkillAssessmentRows } from "../src/evaluation-worker.mjs";

test("only exact candidate quotes support a skill dimension", () => {
  const history = [{ role: "user", content: "I measured EC every morning and adjusted the nutrient solution after checking drainage." }];
  const rows = buildSkillAssessmentRows({
    userId: "user-1",
    sessionId: "session-1",
    history,
    skills: [{
      skill_key: "fertigation",
      skill_name: "Fertigation",
      theory_level: 3,
      reasoning_level: 3,
      practical_level: 4,
      responsibility_level: 2,
      confidence: 0.8,
      assessment_status: "strong_evidence",
      evidence: [
        { dimension: "practical", quote: "I measured EC every morning and adjusted the nutrient solution after checking drainage.", source_type: "past_work" },
        { dimension: "theory", quote: "This quote was never said by the candidate.", source_type: "past_work" }
      ]
    }]
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].practical_level, 4);
  assert.equal(rows[0].theory_level, null);
  assert.equal(rows[0].reasoning_level, null);
  assert.equal(rows[0].responsibility_level, null);
  assert.equal(rows[0].evidence.length, 1);
});

test("empty skill extraction does not create rows", () => {
  assert.deepEqual(buildSkillAssessmentRows({
    userId: "user-1", sessionId: "session-1", history: [], skills: []
  }), []);
});

test("a single short claim is not enough to set a positive level", () => {
  const history = [{ role: "user", content: "I monitor EC daily." }];
  const rows = buildSkillAssessmentRows({
    userId: "user-1", sessionId: "session-1", history,
    skills: [{
      skill_key: "ec_monitoring", skill_name: "EC monitoring",
      theory_level: 3, reasoning_level: 2, practical_level: 2,
      responsibility_level: 2, confidence: 0.9,
      assessment_status: "strong_evidence",
      evidence: [{ dimension: "practical", quote: "I monitor EC daily.", source_type: "past_work" }]
    }]
  });
  assert.equal(rows[0].practical_level, null);
});
