import test from "node:test";
import assert from "node:assert/strict";
import { sendWithPayloadCompaction } from "../src/ai-provider-request.mjs";
import { compactOrchestratorRequestPayload } from "../src/ai-request-budget.mjs";

function makeOrchestratorPayload() {
  return {
    model: "openai/gpt-oss-120b",
    messages: [
      { role: "system", content: "fixed interview rules" },
      {
        role: "user",
        content: JSON.stringify({
          question: "سؤال فعلی: علت افت فشار چیست؟",
          latest_candidate_answer: "پاسخ کامل کارجو: " + "توضیح فنی ".repeat(100),
          earlier_conversation: Array.from({ length: 10 }, (_, index) => ({
            role: index % 2 ? "user" : "assistant",
            content: ("گفتگوی قدیمی شماره " + index + " ").repeat(100)
          })),
          candidate_name: "Candidate",
          is_first_turn: false,
          existing_interview_state: {
            phase: "specialist_exploration",
            current_focus: "diagnostics",
            job_analysis: {
              role_title: "Senior technician",
              work_country: "Iran",
              role_summary: "Experienced technical role",
              competencies: Array.from({ length: 12 }, (_, index) => ({
                skill_key: "skill_" + index,
                skill_name: "Skill " + index,
                priority: "core"
              }))
            },
            candidate_context: {
              responsibilities: [{ value: "Diagnosis", evidence_quote: "I diagnose faults" }]
            },
            skills: [{
              skill_key: "diagnostics",
              skill_name: "Diagnostics",
              dimensions: { reasoning: { level: 3, evidence: [{ quote: "valid evidence" }] } }
            }],
            assessment_trajectory: {
              by_competency: Array.from({ length: 12 }, (_, index) => ({ focus: "area " + index })),
              recent_turns: Array.from({ length: 12 }, (_, index) => ({ turn_index: index + 1 }))
            },
            asked_questions: Array.from({ length: 20 }, (_, index) => ({ text: "Question " + index })),
            confirmed_facts: Array.from({ length: 6 }, (_, index) => ({ fact: "fact " + index })),
            unverified_claims: Array.from({ length: 4 }, (_, index) => ({ claim: "claim " + index })),
            contradictions: Array.from({ length: 4 }, (_, index) => ({ topic: "topic " + index, earlier_quote: "earlier", latest_quote: "latest" })),
            open_questions: Array.from({ length: 8 }, (_, index) => "gap " + index),
            pending_reviews: [{ quote: "preserve this pending evidence", question: "review this", topic: "maintenance", reason: "specialist review" }]
          }
        })
      }
    ]
  };
}

function latestContext(payload) {
  return JSON.parse(payload.messages[1].content);
}

test("retries real orchestrator payload through three 413 compaction levels and succeeds", async () => {
  const requestBody = makeOrchestratorPayload();
  const originalContext = latestContext(requestBody);
  const sentBodies = [];
  const monitorEvents = [];
  const monitor = { mark: (...args) => monitorEvents.push(args) };

  const result = await sendWithPayloadCompaction({
    requestBody,
    send: async body => {
      sentBodies.push(body);
      return sentBodies.length <= 3
        ? new Response("too large", { status: 413 })
        : new Response(JSON.stringify({ choices: [{ message: { content: "{}" } }] }), {
            status: 200,
            headers: { "Content-Type": "application/json" }
          });
    },
    compactPayload: compactOrchestratorRequestPayload,
    monitor,
    maxCompactions: 3
  });

  assert.equal(result.response.status, 200);
  assert.equal(result.compactionLevel, 3);
  assert.equal(sentBodies.length, 4);
  assert.ok(sentBodies.every((body, index) => index === 0 || Buffer.byteLength(body, "utf8") < Buffer.byteLength(sentBodies[index - 1], "utf8")));
  const finalContext = latestContext(JSON.parse(sentBodies[3]));
  assert.equal(finalContext.latest_candidate_answer, originalContext.latest_candidate_answer);
  assert.equal(finalContext.question, originalContext.question);
  assert.equal(finalContext.existing_interview_state.job_analysis.role_title, "Senior technician");
  assert.equal(finalContext.existing_interview_state.candidate_context.responsibilities[0].value, "Diagnosis");
  assert.equal(finalContext.existing_interview_state.skills[0].dimensions.reasoning.evidence[0].quote, "valid evidence");
  assert.equal(finalContext.existing_interview_state.pending_reviews[0].quote, "preserve this pending evidence");
  assert.equal(latestContext(requestBody).latest_candidate_answer, originalContext.latest_candidate_answer);
  assert.equal(monitorEvents.length, 3);
  assert.ok(monitorEvents.every(event => event[0] === "orchestrator_payload_compaction"));
});

test("returns the final 413 after exactly three smaller retries while preserving the latest answer", async () => {
  const requestBody = makeOrchestratorPayload();
  const original = JSON.stringify(requestBody);
  const sentBodies = [];

  const result = await sendWithPayloadCompaction({
    requestBody,
    send: async body => {
      sentBodies.push(body);
      return new Response("still too large", { status: 413 });
    },
    compactPayload: compactOrchestratorRequestPayload,
    maxCompactions: 3
  });

  assert.equal(result.response.status, 413);
  assert.equal(result.compactionLevel, 3);
  assert.equal(sentBodies.length, 4);
  assert.equal(latestContext(requestBody).latest_candidate_answer, latestContext(JSON.parse(original)).latest_candidate_answer);
});

test("does not retry when compaction cannot produce a smaller request", async () => {
  const requestBody = { messages: [{ role: "user", content: "plain text" }] };
  let calls = 0;
  const result = await sendWithPayloadCompaction({
    requestBody,
    send: async () => {
      calls += 1;
      return new Response("too large", { status: 413 });
    },
    compactPayload: compactOrchestratorRequestPayload
  });
  assert.equal(result.response.status, 413);
  assert.equal(result.compactionLevel, 0);
  assert.equal(calls, 1);
});
