import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");

test("technical interviewer distinguishes observation, hypothesis, test, result and confirmed cause", () => {
  assert.match(worker, /EVIDENCE INTERPRETATION AND TECHNICAL CALIBRATION — REQUIRED/);
  assert.match(worker, /Separate five things in the candidate's answer: observation, hypothesis, diagnostic test, measured result, and confirmed cause/);
  assert.match(worker, /Do not treat a proposed test as if it has already been performed/);
  assert.match(worker, /Do not say or imply that the cause is proven, confirmed or definitely correct/);
});

test("interviewer acknowledges diagnostic reasoning without unearned agreement", () => {
  assert.match(worker, /Use calibrated acknowledgements/);
  assert.match(worker, /over generic approval such as "correct" or "that proves it"/);
  assert.match(worker, /Do not invent measurement results or infer that the candidate has already verified the cause/);
});

test("technical judgments account for the candidate's actual operating context", () => {
  assert.match(worker, /actual crop, cultivation system, substrate, season, climate, equipment and production context/);
  assert.match(worker, /Distinguish a candidate's personal field experience from a universal technical claim/);
  assert.match(worker, /do not convert them into "this crop cannot be affected by this pest"/);
  assert.match(worker, /do not automatically agree, dismiss, teach the answer/i);
});
