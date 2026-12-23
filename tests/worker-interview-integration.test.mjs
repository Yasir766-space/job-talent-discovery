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
    assert.match(body.error, /Supabase Auth HTTP 401/);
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


test("Worker completes an authenticated AI-to-Supabase create and resume round-trip", async () => {
  const sessionId = "11111111-1111-4111-8111-111111111111";
  const userId = "22222222-2222-4222-8222-222222222222";
  const persisted = { id: sessionId, user_id: userId, status: "in_progress", interview_state: {}, conversation_history: [] };
  const writes = [];
  const reads = [];
  let aiCalls = 0;
  const aiPayloads = [];
  const integrationEnv = {
    ...env,
    AI: {
      run: async (_model, payload) => {
        aiCalls += 1;
        aiPayloads.push(payload);
        const system = payload.messages?.[0]?.content || "";
        // The conversational orchestrator has a branded system prompt; the
        // separate evidence extractor intentionally uses its own focused prompt.
        if (aiCalls === 1) assert.match(system, /AI Colleague of Job Talent Discovery/);
        return { choices: [{ message: { content: "Welcome. Tell me briefly about your professional experience." } }] };
      }
    }
  };

  await withFetch(async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith("/auth/v1/user")) {
      return Response.json({ id: userId, is_anonymous: false });
    }
    if (target.includes("/rest/v1/interview_sessions") && (!options.method || options.method === "GET")) {
      reads.push(target);
      return Response.json([{
        id: persisted.id,
        interview_state: persisted.interview_state,
        conversation_history: persisted.conversation_history,
        status: persisted.status,
        assessment_summary: null
      }]);
    }
    if (target.includes("/rest/v1/interview_sessions") && options.method === "POST") {
      const row = JSON.parse(options.body);
      writes.push({ method: "POST", row });
      Object.assign(persisted, row, { id: sessionId, user_id: userId });
      return Response.json([{ id: sessionId }], { status: 201 });
    }
    if (target.includes("/rest/v1/interview_sessions") && options.method === "PATCH") {
      const row = JSON.parse(options.body);
      writes.push({ method: "PATCH", row });
      Object.assign(persisted, row);
      return Response.json([{ id: sessionId, ...row }]);
    }
    if (target.includes("/rest/v1/")) return Response.json([]);
    throw new Error("Unexpected external request in Worker integration test: " + target);
  }, async () => {
    const firstResponse = await worker.fetch(new Request("https://worker.test/api/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer integration-token" },
      body: JSON.stringify({ name: "Test Candidate", first: true, history: [], locale: "en" })
    }), integrationEnv);
    assert.equal(firstResponse.status, 200, await firstResponse.clone().text());
    const firstBody = await firstResponse.json();
    assert.equal(firstBody.sessionId, sessionId);
    assert.match(firstBody.reply, /professional experience/);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].method, "POST");
    assert.equal(writes[0].row.status, "in_progress");
    assert.equal(writes[0].row.conversation_history.at(-1).role, "assistant");

    const resumedResponse = await worker.fetch(new Request("https://worker.test/api/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer integration-token" },
      body: JSON.stringify({
        name: "Test Candidate",
        first: false,
        sessionId,
        history: [{ role: "assistant", content: firstBody.reply }],
        locale: "en"
      })
    }), integrationEnv);
    assert.equal(resumedResponse.status, 200, await resumedResponse.clone().text());
    const resumedBody = await resumedResponse.json();
    assert.equal(resumedBody.sessionId, sessionId);
    assert.match(resumedBody.reply, /professional experience/);
    assert.equal(reads.length, 1, "the resumed request must load the persisted session");
    assert.equal(writes.length, 2);
    assert.equal(writes[1].method, "PATCH");
    assert.equal(persisted.conversation_history.at(-1).role, "assistant");
    assert.ok(aiCalls >= 2, "both Worker requests must reach the AI binding");
    assert.equal(aiPayloads[0].max_completion_tokens, 1200);
    assert.deepEqual(aiPayloads[0].chat_template_kwargs, { enable_thinking: false });
    assert.deepEqual(aiPayloads[1].chat_template_kwargs, { enable_thinking: false },
      "the central follow-up orchestrator must also disable GLM thinking mode");
  });
});
