import test from "node:test";
import assert from "node:assert/strict";
import { getAiJsonTokenBudget } from "../src/ai-json-budget.mjs";

test("orchestrator starts with a bounded JSON output budget", () => {
  assert.equal(getAiJsonTokenBudget(0), 4096);
});

test("only the single JSON-repair retry receives the larger bounded budget", () => {
  assert.equal(getAiJsonTokenBudget(1), 6144);
  assert.equal(getAiJsonTokenBudget(2), 6144);
});
