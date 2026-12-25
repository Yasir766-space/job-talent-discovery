import test from "node:test";
import assert from "node:assert/strict";
import { repeatsQuestionGoal } from "../src/question-goal-guard.mjs";

const askedQuestions = [{
  text: "How do you identify the cause?",
  focus: "crop protection",
  question_goal: "identify",
  status: "pending"
}];

test("detects the same question goal repeated under a different wording", () => {
  assert.equal(repeatsQuestionGoal({
    askedQuestions,
    previousQuestion: "How do you identify the cause?",
    currentFocus: "crop protection",
    nextFocus: "crop protection",
    nextQuestionGoal: "identify",
    answerStatus: "assessed",
    action: "continue"
  }), true);
});

test("allows a new stage in the same competency", () => {
  assert.equal(repeatsQuestionGoal({
    askedQuestions,
    previousQuestion: "How do you identify the cause?",
    currentFocus: "crop protection",
    nextFocus: "crop protection",
    nextQuestionGoal: "decide",
    answerStatus: "assessed",
    action: "continue"
  }), false);
});

test("does not block a genuine clarification or a different competency", () => {
  const base = {
    askedQuestions,
    previousQuestion: "How do you identify the cause?",
    currentFocus: "crop protection",
    nextQuestionGoal: "identify",
    answerStatus: "assessed"
  };
  assert.equal(repeatsQuestionGoal({...base, nextFocus:"crop protection", action:"clarify"}), false);
  assert.equal(repeatsQuestionGoal({...base, nextFocus:"climate management", action:"continue"}), false);
});

test("ignores legacy questions without a known goal", () => {
  assert.equal(repeatsQuestionGoal({
    askedQuestions:[{text:"Old question",focus:"crop protection",question_goal:"other"}],
    previousQuestion:"Old question",
    currentFocus:"crop protection",
    nextFocus:"crop protection",
    nextQuestionGoal:"other",
    answerStatus:"assessed",
    action:"continue"
  }), false);
});
