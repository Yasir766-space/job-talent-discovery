import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";
import { applyCompetencyTurn } from "../src/competency-orchestration.mjs";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key",
  AI: { run: async () => ({}) },
  ASSETS: { fetch: async () => new Response("asset") }
};

async function withFetch(mockFetch, callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mockFetch;
  try {
    await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("Worker HTTP route answers CORS preflight without calling external services", async () => {
  const request = new Request("https://worker.test/api/interview", {
    method: "OPTIONS",
    headers: { Origin: "https://job-talent-discovery-admin-test.yaserg271.workers.dev" }
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"),
    "https://job-talent-discovery-admin-test.yaserg271.workers.dev");
});

test("Worker interview route rejects a missing bearer token before contacting Supabase", async () => {
  await withFetch(async () => {
    throw new Error("Supabase must not be called without a bearer token");
  }, async () => {
    const response = await worker.fetch(new Request("https://worker.test/api/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history: [] })
    }), env);
    assert.equal(response.status, 401);
    assert.match((await response.json()).error, /Authentication required/);
  });
});

test("Worker interview route returns a structured 401 when Supabase rejects the session", async () => {
  await withFetch(async () => new Response(JSON.stringify({
    code: "invalid_jwt",
    msg: "JWT expired"
  }), { status: 401, headers: { "Content-Type": "application/json" } }), async () => {
    const response = await worker.fetch(new Request("https://worker.test/api/interview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer expired-token"
      },
      body: JSON.stringify({ history: [] })
    }), env);
    assert.equal(response.status, 401);
    const body = await response.json();
    assert.match(body.error, /invalid_jwt/);
    assert.equal(body.monitor.authentication_status, 401);
  });
});

test("Worker interview route rejects malformed JSON after successful authentication", async () => {
  await withFetch(async () => new Response(JSON.stringify({ id: "candidate-1" }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  }), async () => {
    const response = await worker.fetch(new Request("https://worker.test/api/interview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer valid-token"
      },
      body: "{invalid"
    }), env);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Invalid request format/);
  });
});

test("Worker interview route rejects malformed session IDs before database access", async () => {
  let calls = 0;
  await withFetch(async () => {
    calls += 1;
    return new Response(JSON.stringify({ id: "candidate-1" }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }, async () => {
    const response = await worker.fetch(new Request("https://worker.test/api/interview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer valid-token"
      },
      body: JSON.stringify({ sessionId: "not-a-uuid", history: [] })
    }), env);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Invalid interview session/);
    assert.equal(calls, 1, "only Supabase identity verification should have run");
  });
});

const plan = {
  schema_version: 1,
  current_id: "climate_control",
  items: [
    {
      id: "climate_control", name: "Climate control", status: "in_progress",
      priority: 90, required: true,
      applicable_dimensions: ["reasoning", "practical"],
      required_dimensions: ["reasoning", "practical"],
      evidence_dimensions: [], questions_asked: 1, clarification_count: 0,
      question_budget: 3, clarification_budget: 1, last_question_turn: 1,
      closed_at_turn: 0, reopen_count: 0, close_reason: "", parked_reason: "", reopen_reason: ""
    },
    {
      id: "fertigation", name: "Fertigation", status: "not_started",
      priority: 80, required: true,
      applicable_dimensions: ["reasoning", "practical"],
      required_dimensions: ["reasoning", "practical"],
      evidence_dimensions: [], questions_asked: 0, clarification_count: 0,
      question_budget: 3, clarification_budget: 1, last_question_turn: 0,
      closed_at_turn: 0, reopen_count: 0, close_reason: "", parked_reason: "", reopen_reason: ""
    }
  ]
};

test("Worker competency orchestration closes evidenced skill and binds the next question to a different skill", () => {
  const state = {
    competency_plan: structuredClone(plan),
    skills: [{
      skill_key: "climate_control",
      dimensions: {
        reasoning: { evidence: [{ quote: "I diagnosed the climate fault", turn_index: 2 }] },
        practical: { evidence: [{ quote: "I repaired the controller", turn_index: 2 }] }
      }
    }],
    asked_questions: [{ status: "pending", text: "How do you manage Fertigation?", focus: "" }],
    conversation_control: { current_question_id: "q_2" }
  };
  const existingState = { competency_plan: structuredClone(plan), last_processed_turn: 1 };
  const result = applyCompetencyTurn({
    state, existingState, intent: "answer", answerStatus: "assessed",
    decision: "close", turnIndex: 2, proposedCompetencyId: "fertigation",
    question: "How do you manage Fertigation?", locale: "en"
  });
  assert.equal(result.state.competency_plan.items.find(x => x.id === "climate_control").status, "closed");
  assert.equal(result.state.competency_plan.current_id, "fertigation");
  assert.equal(result.selectedCompetency.id, "fertigation");
  assert.equal(result.state.asked_questions[0].competency_id, "fertigation");
  assert.equal(result.state.asked_questions[0].text, "How do you manage Fertigation?");
});

test("Worker competency orchestration resets only the role plan and preserves historical evidence", () => {
  const historicalSkill = { skill_key: "climate_control", evidence: "historical" };
  const state = {
    competency_plan: structuredClone(plan),
    skills: [historicalSkill],
    asked_questions: [{ status: "pending", competency_id: "climate_control", text: "Old role question" }],
    conversation_control: { current_question_id: "q_1" }
  };
  const result = applyCompetencyTurn({
    state, existingState: { competency_plan: structuredClone(plan) },
    intent: "change_professional_direction", answerStatus: "not_assessed",
    turnIndex: 3, questionExpected: false
  });
  assert.equal(result.reset, true);
  assert.deepEqual(result.state.competency_plan, { schema_version: 1, items: [], current_id: null });
  assert.equal(result.state.skills[0], historicalSkill);
  assert.equal(result.state.asked_questions[0].competency_id, null);
});
