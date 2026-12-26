import test from "node:test";
import assert from "node:assert/strict";
import { buildOrchestratorContext, rateLimitRetryDelayMs } from "../src/ai-request-budget.mjs";

test("bounds recent transcript and removes the current question duplicated in the prompt", () => {
  const history = Array.from({ length: 14 }, (_, index) => ({
    role: index % 2 ? "user" : "assistant",
    content: "message " + index
  }));
  history[12] = { role: "assistant", content: "Current question?" };
  const result = buildOrchestratorContext({ history, currentQuestion: "Current question?", interviewState: {} });
  assert.equal(result.recentConversation.length, 6);
  assert.equal(result.recentConversation.some(item => item.content === "Current question?"), false);
  assert.equal(result.recentConversation.at(-1).content, "message 13");
});

test("keeps competency map and bounded evidence without mutating persisted state", () => {
  const interviewState = {
    schema_version: 1, phase: "specialist_exploration", current_focus: "climate control",
    job_analysis: { role_title: "Head grower", work_country: "Iran", role_summary: "Hydroponic greenhouse management",
      competencies: [{ skill_key: "climate_control", skill_name: "Climate control", why_it_matters: "Maintain crop conditions", priority: "core", coverage_status: "partial" }] },
    skills: [{ skill_key: "climate_control", skill_name: "Climate control", involvement: "direct_execution", assessment_status: "early_evidence",
      dimensions: { practical: { level: 3, evidence: [
        { quote: "I adjust ventilation based on crop response.", source_type: "past_work", turn_index: 2 },
        { quote: "I verify the climate response after adjustment.", source_type: "past_work", turn_index: 4 }
      ] } } }],
    asked_questions: [{ text: "How do you diagnose climate drift?", focus: "climate control", status: "completed", turn_index: 4 }]
  };
  const before = JSON.stringify(interviewState);
  const result = buildOrchestratorContext({ interviewState });
  assert.equal(result.interviewState.job_analysis.competencies[0].skill_key, "climate_control");
  assert.equal(result.interviewState.skills[0].dimensions.practical.level, 3);
  assert.equal(result.interviewState.skills[0].dimensions.practical.evidence.length, 1);
  assert.equal(JSON.stringify(interviewState), before);
  const manyQuestions = {
    asked_questions: Array.from({ length: 25 }, (_, index) => ({
      text: "Question " + index, focus: "area " + index, status: "completed", turn_index: index + 1
    }))
  };
  const questionMemory = buildOrchestratorContext({ interviewState: manyQuestions }).interviewState.asked_questions;
  assert.equal(questionMemory.length, 20);
  assert.equal(questionMemory[0].text, "Question 5");
});

test("honours provider retry metadata up to 22 seconds and declines longer waits", () => {
  assert.equal(rateLimitRetryDelayMs(new Response("", { headers: { "retry-after": "20.835" } })), 20835);
  assert.equal(rateLimitRetryDelayMs(new Response("", { headers: { "retry-after": "25" } })), null);
});

test("uses a short bounded backoff when provider omits reset metadata", () => {
  assert.equal(rateLimitRetryDelayMs(new Response("")), 900);
  assert.equal(rateLimitRetryDelayMs(new Response(""), 1), 1800);
});

test("recognises a pure Persian language preference without treating mixed answers as a switch", async () => {
  const { detectLanguagePreferenceRequest } = await import("../src/ai-request-budget.mjs");
  assert.deepEqual(detectLanguagePreferenceRequest("میتونی فارسی بپرسی؟"), { language: "فارسی", locale: "فارسی" });
  assert.deepEqual(detectLanguagePreferenceRequest("لطفاً به انگلیسی صحبت کن"), { language: "انگلیسی", locale: "انگلیسی" });
  assert.deepEqual(detectLanguagePreferenceRequest("به فارسی بپرس"), { language: "فارسی", locale: "فارسی" });
  assert.deepEqual(detectLanguagePreferenceRequest("فارسی بپرس"), { language: "فارسی", locale: "فارسی" });
  assert.deepEqual(detectLanguagePreferenceRequest("سوالات رو فارسی بپرس"), { language: "فارسی", locale: "فارسی" });
  assert.deepEqual(detectLanguagePreferenceRequest("لطفاً سوال‌ها را به فارسی بپرس"), { language: "فارسی", locale: "فارسی" });
  assert.equal(detectLanguagePreferenceRequest("میتونی فارسی بپرسی؟ EC ورودی من 2.4 است"), null);
  assert.equal(detectLanguagePreferenceRequest("The EC is 2.4 and pH is 5.8"), null);
});


test("includes pending specialist reviews in bounded orchestrator memory", async () => {
  const state = {
    pending_reviews: [{
      quote: "I used an unconventional method.",
      question: "What did you do?",
      topic: "maintenance",
      reason: "The mechanism needs expert review.",
      status: "pending",
      turn_index: 8
    }]
  };
  const result = buildOrchestratorContext({ interviewState: state });
  assert.equal(result.interviewState.pending_reviews.length, 1);
  assert.equal(result.interviewState.pending_reviews[0].topic, "maintenance");
  assert.equal(result.interviewState.pending_reviews[0].status, "pending");
});

test("passes the cumulative per-competency assessment trajectory to the orchestrator", () => {
  const result = buildOrchestratorContext({
    interviewState: {
      assessment_trajectory: {
        version: 1,
        turns: [
          { turn_index: 1, focus: "engine diagnosis", question_type: "diagnosis_reasoning", status: "assessed", concern_type: "none", score: 92, confidence: 0.9, audit_status: "pass" },
          { turn_index: 2, focus: "front suspension", question_type: "diagnosis_reasoning", status: "needs_clarification", concern_type: "technical_error", score: null, confidence: 0.3, audit_status: "not_assessed" }
        ]
      }
    }
  });
  assert.equal(result.interviewState.assessment_trajectory.total_assessed_answers, 1);
  assert.equal(result.interviewState.assessment_trajectory.technical_concerns, 1);
  assert.equal(result.interviewState.assessment_trajectory.by_competency.find(item => item.focus === "engine diagnosis").technical_concerns, 0);
  assert.equal(result.interviewState.assessment_trajectory.by_competency.find(item => item.focus === "front suspension").clarification_turns, 1);
});


test("measures serialized request size in UTF-8 bytes for Persian and multilingual text", async () => {
  const { measureUtf8Bytes } = await import("../src/ai-request-budget.mjs");
  const persian = "پاسخ تخصصی کارجو";
  assert.equal(measureUtf8Bytes(persian), new TextEncoder().encode(persian).byteLength);
  assert.ok(measureUtf8Bytes(persian) > persian.length);
});

test("compacts old orchestrator context without changing the current question or candidate answer", async () => {
  const { compactOrchestratorRequestPayload, measureUtf8Bytes } = await import("../src/ai-request-budget.mjs");
  const answer = "پاسخ اصلی کارجو: " + "توضیح فنی ".repeat(120);
  const question = "سؤال فعلی مصاحبه‌گر: علت افت فشار چیست؟";
  const payload = {
    model: "openai/gpt-oss-120b",
    messages: [
      { role: "system", content: "fixed interview rules" },
      { role: "user", content: JSON.stringify({
        question,
        latest_candidate_answer: answer,
        earlier_conversation: Array.from({ length: 6 }, (_, index) => ({ role: index % 2 ? "user" : "assistant", content: "old context ".repeat(90) })),
        candidate_name: "Candidate",
        is_first_turn: false,
        existing_interview_state: {
          phase: "specialist_exploration",
          current_focus: "diagnostics",
          job_analysis: {
            role_title: "Senior technician",
            work_country: "Iran",
            competencies: [{ skill_key: "diagnostics", skill_name: "Diagnostics", priority: "core" }]
          },
          candidate_context: { responsibilities: [{ value: "Diagnosis", evidence_quote: "I diagnose faults" }] },
          skills: [{ skill_key: "diagnostics", skill_name: "Diagnostics", dimensions: { reasoning: { level: 3, evidence: [{ quote: "valid evidence" }] } } }],
          assessment_trajectory: {
            total_assessed_answers: 12,
            by_competency: Array.from({ length: 12 }, (_, index) => ({ focus: "area " + index, assessed_answers: 1 })),
            recent_turns: Array.from({ length: 12 }, (_, index) => ({ turn_index: index + 1, focus: "area " + index }))
          },
          asked_questions: Array.from({ length: 20 }, (_, index) => ({ text: "Question " + index, status: "completed" })),
          confirmed_facts: Array.from({ length: 6 }, (_, index) => ({ fact: "fact " + index })),
          unverified_claims: Array.from({ length: 4 }, (_, index) => ({ claim: "claim " + index })),
          contradictions: Array.from({ length: 4 }, (_, index) => ({ topic: "topic " + index })),
          open_questions: Array.from({ length: 8 }, (_, index) => "gap " + index),
          pending_reviews: [{ quote: "keep this unresolved evidence", question }]
        }
      }) }
    ]
  };
  const original = JSON.stringify(payload);
  const compacted = compactOrchestratorRequestPayload(payload, 2);
  assert.ok(compacted);
  assert.ok(measureUtf8Bytes(JSON.stringify(compacted)) < measureUtf8Bytes(original));
  const compactedContext = JSON.parse(compacted.messages[1].content);
  assert.equal(compactedContext.latest_candidate_answer, answer);
  assert.equal(compactedContext.question, question);
  assert.equal(compactedContext.existing_interview_state.job_analysis.role_title, "Senior technician");
  assert.equal(compactedContext.existing_interview_state.candidate_context.responsibilities[0].value, "Diagnosis");
  assert.equal(compactedContext.existing_interview_state.skills[0].dimensions.reasoning.evidence[0].quote, "valid evidence");
  assert.equal(compactedContext.existing_interview_state.pending_reviews[0].quote, "keep this unresolved evidence");
  assert.equal(JSON.stringify(payload), original);
});

test("does not compact unrecognised or non-orchestrator payloads", async () => {
  const { compactOrchestratorRequestPayload } = await import("../src/ai-request-budget.mjs");
  assert.equal(compactOrchestratorRequestPayload({ messages: [{ role: "user", content: "plain text" }] }, 1), null);
  assert.equal(compactOrchestratorRequestPayload({ messages: [] }, 1), null);
});
