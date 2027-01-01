import test from "node:test";
import assert from "node:assert/strict";
import { parseAiJsonContent } from "../src/ai-json.mjs";

const expected = { focus: "Climate", reply: "How do you diagnose VPD?" };

test("parses plain JSON strings", () => {
  assert.deepEqual(parseAiJsonContent('{"focus":"Climate","reply":"How do you diagnose VPD?"}'), expected);
});

test("strips DeepSeek reasoning blocks before parsing JSON", () => {
  const content = '<think>Let me reason through the request.</think>\n{"focus":"Climate","reply":"How do you diagnose VPD?"}';
  assert.deepEqual(parseAiJsonContent(content), expected);
});

test("parses fenced JSON", () => {
  const fenced = "\u0060\u0060\u0060json\n{\"focus\":\"Climate\",\"reply\":\"How do you diagnose VPD?\"}\n\u0060\u0060\u0060";
  assert.deepEqual(parseAiJsonContent(fenced), expected);
});

test("extracts a JSON object surrounded by harmless prose", () => {
  assert.deepEqual(parseAiJsonContent('Result:\n{"focus":"Climate","reply":"How do you diagnose VPD?"}\nDone.'), expected);
});

test("supports OpenAI-compatible array text content", () => {
  assert.deepEqual(parseAiJsonContent([{ type: "text", text: '{"focus":"Climate","reply":"How do you diagnose VPD?"}' }]), expected);
});

test("supports object-shaped content with a text field", () => {
  assert.deepEqual(parseAiJsonContent({ text: '{"focus":"Climate","reply":"How do you diagnose VPD?"}' }), expected);
});

test("preserves braces and escaped quotes inside string values", () => {
  assert.deepEqual(parseAiJsonContent('prefix {"focus":"Climate","reply":"How do you handle \\"hot spots\\"?"} suffix'), {
    focus: "Climate",
    reply: 'How do you handle "hot spots"?'
  });
});

test("rejects malformed or missing JSON instead of fabricating fields", () => {
  assert.throws(() => parseAiJsonContent("not JSON"), /invalid JSON/);
  assert.throws(() => parseAiJsonContent(null), /unsupported content format/);
});
