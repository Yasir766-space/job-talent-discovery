import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");

test("interviewer contract carries persisted responsibility IDs into every competency", () => {
  assert.match(worker, /responsibility_id.*existing_interview_state\.role_intake\.selected_responsibility_ids/);
  assert.match(worker, /role_intake.*inventory.*selected_responsibility_ids/s);
  assert.match(worker, /Every competency MUST include responsibility_id/);
});

test("Worker validates selections against the previously persisted inventory", () => {
  assert.match(worker, /existingInterviewState\.role_intake\?\.inventory/);
  assert.match(worker, /previousInventoryIds\.has\(id\)/);
  assert.match(worker, /validInventoryIds\.has\(id\)/);
});

test("top-level role intake output is passed into durable interview state", () => {
  assert.match(worker, /role_intake: parsedReview\.role_intake[\s\S]{0,200}undefined/);
});
