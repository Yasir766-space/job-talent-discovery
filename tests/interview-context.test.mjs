import assert from "node:assert/strict";
import test from "node:test";
import { buildInterviewModelHistory } from "../src/interview-context.mjs";

test("preserves earlier candidate corrections and bounded long conversation context", () => {
  const history = [
    { role: "user", content: "My main work is greenhouse management, not automotive repair." },
    { role: "assistant", content: "What responsibilities did you handle?" },
    { role: "user", content: "I managed climate, fertigation and the production team." },
    ...Array.from({ length: 40 }, (_, i) => [
      { role: "assistant", content: `Question ${i}?` },
      { role: "user", content: `Answer ${i} with relevant work detail.` }
    ]).flat()
  ];
  const modelHistory = buildInterviewModelHistory(history);
  const text = modelHistory.map(item => item.content).join("\n");
  assert.equal(modelHistory.length, 83);
  assert.match(text, /My main work is greenhouse management/);
  assert.match(text, /climate, fertigation and the production team/);
});

test("bounds history size while preserving every retained message", () => {
  const history = Array.from({ length: 110 }, (_, index) => ({
    role: index % 2 ? "user" : "assistant",
    content: `Message ${index}: ${"details ".repeat(200)}`
  }));
  const result = buildInterviewModelHistory(history);
  assert.equal(result.length, 100);
  assert.ok(result.reduce((sum, item) => sum + item.content.length, 0) <= 75000);
  assert.match(result[0].content, /Message 10/);
});
