import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAnswerAssessment } from "../src/answer-scoring.mjs";

test("context answers cannot be penalized for missing technical reasoning or accuracy", () => {
  const result = normalizeAnswerAssessment("context", {
    relevance: 4, specificity: 4, reasoning: 0, technical_accuracy: 0, consistency: null
  });
  assert.equal(result.score, 100);
  assert.deepEqual(result.dimensions, {
    relevance: 4, specificity: 4, reasoning: null, technical_accuracy: null, consistency: null
  });
});

test("responsibility and authority answers use only applicable dimensions", () => {
  const result = normalizeAnswerAssessment("responsibility", {
    relevance: 4, specificity: 3, reasoning: 0, technical_accuracy: 0, consistency: 4
  });
  assert.equal(result.score, 90);
  assert.equal(result.dimensions.reasoning, null);
  assert.equal(result.dimensions.technical_accuracy, null);
});

test("technical questions retain technical and reasoning dimensions", () => {
  const result = normalizeAnswerAssessment("technical_knowledge", {
    relevance: 4, specificity: 3, reasoning: 3, technical_accuracy: 2, consistency: null
  });
  assert.equal(result.dimensions.reasoning, 3);
  assert.equal(result.dimensions.technical_accuracy, 2);
  assert.equal(result.score, 74);
});

test("unclear answers can leave uncertain dimensions unscored", () => {
  const result = normalizeAnswerAssessment("practical_experience", {
    relevance: 4, specificity: null, reasoning: null, technical_accuracy: null, consistency: null
  }, "needs_clarification");
  assert.equal(result.score, null);
  assert.equal(result.applicable_weight, 20);
});

test("not-assessed turns have null dimensions and null score", () => {
  const result = normalizeAnswerAssessment("context", {
    relevance: 4, specificity: 4, reasoning: 4, technical_accuracy: 4, consistency: 4
  }, "not_assessed");
  assert.equal(result.score, null);
  assert.ok(Object.values(result.dimensions).every(value => value === null));
});

test("missing or unsupported question type is rejected instead of guessed", () => {
  assert.throws(() => normalizeAnswerAssessment(undefined, { relevance: 4 }), /valid question_type/);
});


test("a clarification never exposes a provisional percentage as a completed score", () => {
  const result = normalizeAnswerAssessment("technical_knowledge", {
    relevance: 4, specificity: null, reasoning: null, technical_accuracy: null, consistency: null
  }, "needs_clarification");
  assert.equal(result.score, null);
  assert.equal(result.dimensions.relevance, 4);
});
