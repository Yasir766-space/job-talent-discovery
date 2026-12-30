import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");

test("candidate-selected responsibilities strictly bound the assessment competency map", () => {
  assert.match(worker, /ASSESSMENT SCOPE IS CONTROLLED BY THE CANDIDATE/);
  assert.match(worker, /competencies MUST contain only those selected responsibilities/);
  assert.match(worker, /Role relevance alone is NOT permission/);
  assert.match(worker, /Unselected domains must not be added to the competency map or treated as uncovered assessment targets/);
});

test("interviewer cannot rotate into an unselected occupation-wide competency", () => {
  assert.match(worker, /only for the candidate-authorized assessment scope, not the whole occupation by default/);
  assert.match(worker, /Never use an unselected role-wide competency as the next question target/);
  assert.match(worker, /NEVER INTRODUCE AN UNSELECTED SPECIALTY/);
});

test("cross-disciplinary knowledge stays subordinate to a selected responsibility", () => {
  assert.match(worker, /Cross-disciplinary knowledge may be tested only as a necessary diagnostic element inside a scenario for a selected responsibility/);
  assert.match(worker, /do not turn the prerequisite into a separate competency or independent topic/);
});

test("automotive scope regression blocks independent electrical questions when only engine diagnostics and suspension were selected", () => {
  assert.match(worker, /if the candidate selected engine diagnostics and suspension/);
  assert.match(worker, /do not independently assess automotive electrical\/charging systems/);
  assert.match(worker, /A question about battery\/alternator diagnosis is out of scope unless electrical\/charging work was selected/);
});
