import assert from "node:assert/strict";
import test from "node:test";
import { buildInterviewModelHistory } from "../interview-context.mjs";

function historyWithEarlierCase(question, correction, answer) {
  const history = [
    { role: "assistant", content: question },
    { role: "user", content: correction },
    { role: "assistant", content: "Could you describe a customer situation you handled?" },
    { role: "user", content: answer }
  ];

  for (let turn = 0; turn < 18; turn += 1) {
    history.push(
      { role: "assistant", content: `What else is part of your work, step ${turn}?` },
      { role: "user", content: `I also handle my regular work, step ${turn}.` }
    );
  }
  return history;
}

test("keeps hairstyling corrections and an answered customer example in model context", () => {
  const history = historyWithEarlierCase(
    "How do you choose a hair-colouring formula?",
    "I don't do colour. My work is updos and blow-drying.",
    "I consult with the client about the event and hair texture, then recommend an updo that suits them."
  );
  const modelHistory = buildInterviewModelHistory(history);
  const conversation = modelHistory.map(item => item.content).join("\n");

  assert.equal(modelHistory.length, history.length);
  assert.match(conversation, /I don't do colour/);
  assert.match(conversation, /updos and blow-drying/);
  assert.match(conversation, /consult with the client about the event and hair texture/);
  assert.match(conversation, /Could you describe a customer situation you handled\?/);
});

test("keeps an electrician's responsibility correction and answered diagnostic example", () => {
  const history = historyWithEarlierCase(
    "How do you wire a new residential circuit?",
    "I don't do residential wiring; I maintain industrial motors and diagnose faults.",
    "I isolate the motor, check the supply and connections, then compare the readings with its normal operating values."
  );
  const conversation = buildInterviewModelHistory(history)
    .map(item => item.content)
    .join("\n");

  assert.match(conversation, /I don't do residential wiring/);
  assert.match(conversation, /maintain industrial motors and diagnose faults/);
  assert.match(conversation, /compare the readings with its normal operating values/);
});

test("bounds retained history to a token-conscious 100-message context", () => {
  const history = Array.from({ length: 110 }, (_, index) => ({
    role: index % 2 ? "user" : "assistant",
    content: `Message ${index}: ${"details ".repeat(200)}`
  }));
  const modelHistory = buildInterviewModelHistory(history);

  assert.equal(modelHistory.length, 100);
  assert.equal(modelHistory[0].content.startsWith("Message 10:"), true);
  assert.ok(modelHistory.every(item => item.content.length <= 1000));
});

test("caps worst-case model context without dropping retained messages", () => {
  const history = Array.from({ length: 100 }, (_, index) => ({
    role: "user",
    content: `Candidate message ${index}: ${"details ".repeat(200)}`,
    ai_assistance: "translation"
  }));
  const modelHistory = buildInterviewModelHistory(history, {
    translation: "translation assistance only reported"
  });

  assert.equal(modelHistory.length, 100);
  assert.ok(modelHistory.reduce((total, item) => total + item.content.length, 0) <= 75000);
  assert.match(modelHistory[0].content, /Earlier text omitted/);
  assert.match(modelHistory[0].content, /translation assistance only reported/);
});
