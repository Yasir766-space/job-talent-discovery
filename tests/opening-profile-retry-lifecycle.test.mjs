import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const ORIGINAL_CONTEXT = "Welcome; what work do you do?";
const ORIGINAL_PROFILE = "I am a greenhouse head grower with 14 years of experience in the Netherlands.";
const RECOVERY_REPLY = "Your introduction and professional profile were saved. A temporary technical issue prevented job-title analysis. Tap send with an empty message to retry so the AI can review your introduction.";

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function createHarness(t, providerOutcomes) {
  const sessions = new Map();
  const answerAssessments = new Map();
  const providerRequests = [];
  const answerAssessmentWrites = [];
  const skillAssessmentWrites = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    const method = String(init.method || "GET").toUpperCase();

    if (url.pathname === "/auth/v1/user") return jsonResponse({ id: USER_ID, email: "candidate@example.test" });

    if (url.pathname === "/rest/v1/interview_sessions") {
      if (method === "POST") {
        const row = { ...JSON.parse(init.body), id: SESSION_ID };
        sessions.set(SESSION_ID, row);
        return jsonResponse([row]);
      }
      if (method === "GET") {
        if (url.searchParams.get("select") === "id,user_id") {
          return jsonResponse([{ id: SESSION_ID, user_id: USER_ID }]);
        }
        return jsonResponse(sessions.has(SESSION_ID) ? [sessions.get(SESSION_ID)] : []);
      }
      if (method === "PATCH") {
        const row = sessions.get(SESSION_ID);
        assert.ok(row, "patch must target the existing interview session");
        Object.assign(row, JSON.parse(init.body));
        return jsonResponse([row]);
      }
    }

    if (url.pathname === "/rest/v1/candidate_answer_assessments") {
      if (method === "GET") {
        const turnIndex = url.searchParams.get("turn_index")?.replace(/^eq\./, "");
        const row = answerAssessments.get(`${SESSION_ID}:${turnIndex}`);
        return jsonResponse(row ? [row] : []);
      }
      if (method === "DELETE") {
        answerAssessments.delete(`${SESSION_ID}:1`);
        return new Response(null, { status: 204 });
      }
      if (method === "POST") {
        const row = JSON.parse(init.body);
        answerAssessmentWrites.push(row);
        answerAssessments.set(`${row.session_id}:${row.turn_index}`, row);
        return jsonResponse([row]);
      }
    }

    if (url.pathname === "/rest/v1/candidate_skill_assessments") {
      if (method === "GET") return jsonResponse([]);
      if (method === "POST") {
        const rows = JSON.parse(init.body);
        skillAssessmentWrites.push(...rows);
        return jsonResponse(rows);
      }
    }

    if (url.hostname === "llm.aradai.ir") {
      const body = JSON.parse(init.body);
      providerRequests.push(body);
      const outcome = providerOutcomes.shift();
      assert.ok(outcome, "a provider outcome must be configured for each attempt");
      if (outcome.type === "failure") {
        return jsonResponse({ error: { message: "simulated provider outage" } }, 503);
      }
      return jsonResponse({
        id: `provider-response-${providerRequests.length}`,
        choices: [{
          finish_reason: "stop",
          message: { content: JSON.stringify(outcome.review) }
        }]
      });
    }

    throw new Error(`Unexpected request in test harness: ${method} ${url.pathname}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const env = {
    SUPABASE_URL: "https://supabase.example.test",
    SUPABASE_ANON_KEY: "test-anon-key",
    SUPABASE_SECRET_KEY: "sb_secret_test-only-fixture",
    AI_PROVIDER: "aradcloud",
    AI_MODEL: "arad/model-9a260147e98d468b43f64fe8ad8e65e1",
    ARADCLOUD_API_KEY: "test-provider-key"
  };

  async function interview({ history, sessionId = null, first = false }) {
    const response = await worker.fetch(new Request("https://worker.example.test/api/interview", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-access-token",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "Candidate", history, first, sessionId })
    }), env);
    return { response, data: await response.json() };
  }

  return {
    answerAssessmentWrites,
    answerAssessments,
    interview,
    providerRequests,
    sessions,
    skillAssessmentWrites
  };
}

function successfulOpeningReview() {
  const question = "Does this title accurately represent your responsibilities?";
  return {
    status: "not_assessed",
    question_type: "context",
    question_goal: "identify",
    concern_type: "not_applicable",
    explanation: "",
    follow_up_question: null,
    evidence_quote: "",
    next_question: question,
    assistant_reply: question,
    state_update: {
      phase: "context",
      current_focus: "role title confirmation",
      job_analysis: {
        role_title: "Greenhouse head grower",
        work_country: "Netherlands",
        role_summary: "Leads greenhouse growing operations.",
        reset_competencies: false,
        competencies: []
      },
      context_updates: [{
        field: "experience_years",
        value: "14 years",
        evidence_quote: "14 years"
      }],
      skill_updates: [],
      confirmed_facts: [],
      unverified_claims: [],
      contradictions: [],
      open_questions: []
    },
    role_intake: {
      selection_status: "unclear",
      inventory: [],
      selected_responsibility_ids: [],
      inferred_role_title: "Greenhouse head grower",
      role_summary: "Leads greenhouse growing operations.",
      title_confirmation: "unclear"
    },
    decision: {
      action: "context_question",
      next_focus: "role title confirmation",
      reason_summary: "Confirm the proposed role title."
    }
  };
}

function recoveryAssistant(reply = RECOVERY_REPLY) {
  return {
    role: "assistant",
    content: reply,
    question_provenance: "aradcloud",
    reply_source: "system_recovery",
    question_provider: "aradcloud",
    question_model: "arad/model-9a260147e98d468b43f64fe8ad8e65e1",
    opening_profile_retry: true
  };
}

test("opening-profile retry survives repeated provider failures and then succeeds on the original turn", async t => {
  const harness = createHarness(t, [
    { type: "failure" },
    { type: "failure" },
    { type: "failure" },
    { type: "success", review: successfulOpeningReview() }
  ]);
  const first = await harness.interview({
    history: [
      { role: "assistant", content: ORIGINAL_CONTEXT },
      { role: "user", content: ORIGINAL_PROFILE }
    ],
    first: true
  });

  assert.equal(first.response.status, 200);
  assert.equal(first.data.answerAssessment, null);
  assert.equal(first.data.openingProfileRetry, true);
  assert.equal(first.data.decision.action, "pending_review");
  assert.equal(first.data.sessionId, SESSION_ID);
  let session = harness.sessions.get(SESSION_ID);
  assert.equal(session.interview_state.last_processed_turn, 1);
  assert.equal(session.interview_state.opening_profile_retry, true);
  assert.deepEqual(session.interview_state.skills, []);
  assert.deepEqual(session.interview_state.assessment_trajectory.turns, []);
  assert.equal(session.conversation_history.filter(item => item.role === "user").length, 1);
  assert.equal(harness.answerAssessmentWrites.length, 0);
  assert.equal(harness.skillAssessmentWrites.length, 0);

  let clientHistory = [
    { role: "assistant", content: ORIGINAL_CONTEXT },
    { role: "user", content: ORIGINAL_PROFILE },
    recoveryAssistant(first.data.reply)
  ];
  for (let retry = 0; retry < 2; retry += 1) {
    const response = await harness.interview({
      history: clientHistory.slice(0, -1),
      sessionId: SESSION_ID
    });
    assert.equal(response.response.status, 200);
    assert.equal(response.data.answerAssessment, null);
    assert.equal(response.data.openingProfileRetry, true, JSON.stringify({
      response: response.data,
      sessionState: harness.sessions.get(SESSION_ID)?.interview_state,
      storedHistory: harness.sessions.get(SESSION_ID)?.conversation_history,
      providerRequests: harness.providerRequests.length
    }));
    assert.equal(response.data.sessionId, SESSION_ID);

    session = harness.sessions.get(SESSION_ID);
    assert.equal(session.interview_state.last_processed_turn, 1);
    assert.equal(session.interview_state.opening_profile_retry, true);
    assert.deepEqual(session.interview_state.skills, []);
    assert.deepEqual(session.interview_state.assessment_trajectory.turns, []);
    assert.equal(session.conversation_history.filter(item => item.role === "user").length, 1);
    assert.equal(session.conversation_history.at(-1).reply_source, "system_recovery");

    clientHistory = [
      { role: "assistant", content: ORIGINAL_CONTEXT },
      { role: "user", content: ORIGINAL_PROFILE },
      recoveryAssistant(response.data.reply)
    ];
  }

  harness.answerAssessments.set(`${SESSION_ID}:1`, {
    session_id: SESSION_ID,
    turn_index: 1,
    answer_excerpt: ORIGINAL_PROFILE.slice(0, 60),
    status: "not_assessed",
    score: null
  });
  const success = await harness.interview({
    history: clientHistory.slice(0, -1),
    sessionId: SESSION_ID
  });
  assert.equal(success.response.status, 200);
  assert.equal(success.data.reply, successfulOpeningReview().next_question);
  assert.equal(success.data.answerAssessment, null);
  assert.equal(success.data.openingProfileRetry, false);

  session = harness.sessions.get(SESSION_ID);
  assert.equal(session.interview_state.last_processed_turn, 1);
  assert.equal(session.interview_state.opening_profile_retry, false);
  assert.equal(session.conversation_history.filter(item => item.role === "user").length, 1);
  assert.equal(session.conversation_history.at(-1).reply_source, "aradcloud");
  assert.equal(session.conversation_history.at(-1).opening_profile_retry, false);
  assert.equal(harness.answerAssessments.has(`${SESSION_ID}:1`), false);
  assert.equal(harness.answerAssessmentWrites.length, 0);
  assert.equal(harness.skillAssessmentWrites.length, 0);
  assert.equal(harness.providerRequests.length, 4);

  for (const body of harness.providerRequests) {
    const serializedPrompt = JSON.stringify(body.messages);
    assert.match(serializedPrompt, /greenhouse head grower with 14 years/i);
    assert.match(serializedPrompt, /Welcome; what work do you do\?/);
    assert.doesNotMatch(serializedPrompt, /temporary technical issue/i);
  }
});

test("an ordinary pending-assessment replay remains idempotent and does not become an opening retry", async t => {
  const pendingReply = "I’ll retain this answer without a score for specialist review.";
  const ordinaryRecovery = {
    role: "assistant",
    content: pendingReply,
    question_provenance: "aradcloud",
    reply_source: "system_recovery",
    question_provider: "aradcloud",
    question_model: "arad/model-9a260147e98d468b43f64fe8ad8e65e1",
    opening_profile_retry: false
  };
  const harness = createHarness(t, []);
  harness.sessions.set(SESSION_ID, {
    id: SESSION_ID,
    user_id: USER_ID,
    status: "in_progress",
    assessment_summary: null,
    interview_state: {
      schema_version: 1,
      phase: "specialist_exploration",
      current_focus: "motor diagnostics",
      last_processed_turn: 2,
      opening_profile_retry: false,
      skills: [],
      pending_reviews: [{
        quote: "I would inspect the sensor wiring.",
        question: "What do you measure first?",
        topic: "motor diagnostics",
        reason: "The provider attempt failed before the answer could be evaluated.",
        turn_index: 2,
        status: "pending"
      }]
    },
    conversation_history: [
      { role: "user", content: "I repair vehicle motors." },
      { role: "assistant", content: "What do you measure first?" },
      { role: "user", content: "I would inspect the sensor wiring." },
      ordinaryRecovery
    ]
  });
  harness.answerAssessments.set(`${SESSION_ID}:2`, {
    session_id: SESSION_ID,
    turn_index: 2,
    answer_excerpt: "I would inspect the sensor wiring.",
    status: "not_assessed",
    score: null
  });

  const replay = await harness.interview({
    history: [
      { role: "user", content: "I repair vehicle motors." },
      { role: "assistant", content: "What do you measure first?" },
      { role: "user", content: "I would inspect the sensor wiring." }
    ],
    sessionId: SESSION_ID
  });
  assert.equal(replay.response.status, 200, JSON.stringify(replay.data));
  assert.equal(replay.data.reply, pendingReply);
  assert.equal(replay.data.answerAssessment.status, "not_assessed");
  assert.equal(replay.data.openingProfileRetry, undefined);
  assert.equal(harness.providerRequests.length, 0);
  assert.equal(harness.answerAssessments.has(`${SESSION_ID}:2`), true);
  assert.equal(harness.sessions.get(SESSION_ID).conversation_history.length, 4);
  assert.equal(harness.sessions.get(SESSION_ID).interview_state.pending_reviews.length, 1);
});
