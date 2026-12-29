import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { INTERVIEW_QUESTION_STYLE_RULES } from "../src/interview-question-style.mjs";

test("the interviewer shares plain-language rules across question-generation paths", async () => {
  const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");
  assert.ok(worker.includes('import { INTERVIEW_QUESTION_STYLE_RULES } from "./src/interview-question-style.mjs"'));
  assert.ok(worker.includes("${INTERVIEW_QUESTION_STYLE_RULES}"));
  assert.ok(worker.split("${INTERVIEW_QUESTION_STYLE_RULES}").length - 1 >= 2,
    "both the first specialist-question generator and the central interviewer must use the same rules");
});

test("plain-language rules require one short, direct, non-academic question", () => {
  assert.match(INTERVIEW_QUESTION_STYLE_RULES, /one question about one skill and one decision/i);
  assert.match(INTERVIEW_QUESTION_STYLE_RULES, /do not exceed 28 words/i);
  assert.match(INTERVIEW_QUESTION_STYLE_RULES, /nested conditions/i);
  assert.match(INTERVIEW_QUESTION_STYLE_RULES, /senior question can still be short and clear/i);
  assert.match(INTERVIEW_QUESTION_STYLE_RULES, /one short, specific follow-up/i);
});

test("the English-teacher follow-up example stays short and practical", () => {
  const question = "When you notice this problem, what do you check first in the student's writing?";
  assert.ok(question.split(/\s+/).length <= 22);
  assert.equal((question.match(/\?/g) || []).length, 1);
});
