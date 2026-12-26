import test from "node:test";
import assert from "node:assert/strict";
import { detectCandidateConversationCommand, detectCandidateTopicRedirect } from "../src/candidate-intent.mjs";

test("recognises Persian request to ask the next question", () => {
  assert.deepEqual(detectCandidateConversationCommand("سوال بعدی رو بپرس"), {
    kind: "request_next_question"
  });
});

test("recognises English request to ask the next question", () => {
  assert.deepEqual(detectCandidateConversationCommand("Ask the next question please"), {
    kind: "request_next_question"
  });
});

test("does not classify a normal technical answer as a control command", () => {
  assert.equal(detectCandidateConversationCommand("باتری و اتصالات را بررسی می‌کنم"), null);
});

test("recognises concise Persian mechanic profession correction", () => {
  assert.deepEqual(detectCandidateTopicRedirect("من مکانیک هستم"), {
    kind: "explicit_work_context_correction",
    focus: "automotive mechanics",
    current_work: "مکانیکی",
    evidence_quote: "من مکانیک هستم"
  });
});

test("recognises other explicit Persian profession corrections", () => {
  assert.equal(detectCandidateTopicRedirect("من تعمیرکار خودرو هستم")?.current_work, "تعمیرات خودرو");
});

test("does not mistake generic statements for profession corrections", () => {
  assert.equal(detectCandidateTopicRedirect("من خسته هستم"), null);
});
