import test from "node:test";
import assert from "node:assert/strict";
import { buildSkillAssessmentRows } from "../src/evaluation-worker.mjs";

test("only exact candidate quotes support a skill dimension", () => {
  const history = [{ role: "user", content: "I measured EC every morning and adjusted the nutrient solution after checking drainage." }];
  const rows = buildSkillAssessmentRows({
    userId: "user-1", sessionId: "session-1", history,
    skills: [{
      skill_key: "fertigation", skill_name: "Fertigation",
      theory_level: 3, reasoning_level: 3, practical_level: 4, responsibility_level: 2,
      confidence: 0.8, assessment_status: "strong_evidence",
      evidence: [
        { dimension: "practical", quote: "I measured EC every morning and adjusted the nutrient solution after checking drainage.", source_type: "past_work" },
        { dimension: "theory", quote: "This quote was never said by the candidate.", source_type: "past_work" }
      ]
    }]
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].practical_level, null); // One brief claim is not detailed enough.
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

test("a detailed exact candidate statement can support one dimension", () => {
  const quote = "In my previous greenhouse I checked the drainage EC each morning, compared it with the feed EC, then adjusted the nutrient recipe gradually and checked the next day's root-zone response before making another change.";
  const rows = buildSkillAssessmentRows({
    userId: "user-1", sessionId: "session-1",
    history: [{ role: "user", content: quote }],
    skills: [{
      skill_key: "fertigation", skill_name: "Fertigation",
      theory_level: null, reasoning_level: null, practical_level: 3, responsibility_level: null,
      confidence: 0.8, assessment_status: "early_evidence",
      evidence: [{ dimension: "practical", quote, source_type: "past_work" }]
    }]
  });
  assert.equal(rows[0].practical_level, 3);
});
