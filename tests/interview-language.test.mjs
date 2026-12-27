import test from "node:test";
import assert from "node:assert/strict";
import { detectInterviewLanguage, normalizeInterviewLanguage, resolveInterviewLanguage } from "../src/interview-language.mjs";

test("detects Persian answers that contain no Persian-exclusive letters", () => {
  assert.equal(detectInterviewLanguage("همه موارد"), "fa");
  assert.equal(detectInterviewLanguage("من مسئولیت همه موارد را دارم"), "fa");
});

test("distinguishes common Arabic wording and Turkish characters", () => {
  assert.equal(detectInterviewLanguage("كل هذه المسؤوليات من مهامي"), "ar");
  assert.equal(detectInterviewLanguage("Bu görevlerin hepsi benim sorumluluğum"), "tr");
  assert.equal(detectInterviewLanguage("I handle all listed responsibilities"), "en");
});

test("normalizes explicit language choices", () => {
  assert.equal(normalizeInterviewLanguage("فارسی"), "fa");
  assert.equal(normalizeInterviewLanguage("Farsi"), "fa");
  assert.equal(normalizeInterviewLanguage("العربية"), "ar");
  assert.equal(normalizeInterviewLanguage("unknown"), null);
});


test("an explicit language request overrides a previously stored preference", () => {
  assert.equal(resolveInterviewLanguage({ requestedLanguage: "فارسی", preferredLanguage: "en", fallbackText: "Hello" }), "fa");
  assert.equal(resolveInterviewLanguage({ requestedLanguage: "Turkish", preferredLanguage: "fa" }), "tr");
  assert.equal(resolveInterviewLanguage({ preferredLanguage: "fa", fallbackText: "Hello" }), "fa");
});
