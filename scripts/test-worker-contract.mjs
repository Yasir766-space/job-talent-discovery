import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile("worker.js", "utf8");
assert.ok(source.includes("export default {"), "Worker module export must exist");
const executable = source.replace("export default {", "globalThis.__worker = {");
const sessionId = "11111111-2222-4333-8444-555555555555";
const userId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const candidateAnswer = "In my previous role, I personally calibrated the emitters and checked runoff EC every morning. I adjusted irrigation frequency after comparing drain volume with root-zone moisture. In a hypothetical scenario, I would check emitter uniformity before changing the schedule.";
const quoteA = "I personally calibrated the emitters and checked runoff EC every morning.";
const quoteB = "I adjusted irrigation frequency after comparing drain volume with root-zone moisture.";
const quoteC = "In a hypothetical scenario, I would check emitter uniformity before changing the schedule.";

function response(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

function createHarness(options = {}) {
  const calls = [];
  let groqCalls = 0;
  const assessment = {
    skills: [{
      skill_key: "irrigation_management",
      skill_name: "Irrigation management",
      theory_level: null,
      reasoning_level: 3,
      practical_level: 3,
      responsibility_level: null,
      confidence: 0.86,
      assessment_status: "early_evidence",
      evidence: [
        { dimension: "practical", quote: quoteA, source_type: "past_work" },
        { dimension: "practical", quote: quoteB, source_type: "past_work" },
        { dimension: "practical", quote: "This quotation is invented and not present in the candidate's message.", source_type: "past_work" },
        { dimension: "practical", quote: quoteC, source_type: "scenario" }
      ]
    }]
  };
  const fetchMock = async (input, init = {}) => {
    const url = String(input);
    const method = init.method || "GET";
    calls.push({ url, method, body: init.body ? JSON.parse(init.body) : null });
    if (url.includes("/auth/v1/user")) return response({ id: options.userId || userId, is_anonymous: options.anonymous === true });
    if (url.includes("/rest/v1/candidate_discovery_consents") && method === "GET") {
      if (url.includes("discoverable=eq.true")) return response(options.consentRows || [{ user_id: "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff" }]);
      return response(options.savedConsent ? [options.savedConsent] : []);
    }
    if (url.includes("/rest/v1/candidate_discovery_consents") && method === "POST") return response([JSON.parse(init.body)], 201);
    if (url.includes("/rest/v1/candidate_privacy_events") && method === "POST") return response({ ok: true }, 201);
    if (url.includes("/rest/v1/employer_needs") && method === "GET") return response(options.employerNeeds || [{ id: "99999999-8888-4777-8666-555555555555", status: "ready", hiring_brief: { ready: true, role_title: "Senior Grower", business_challenge: "Recurring irrigation inconsistency", responsibilities: ["Manage irrigation"], required_capabilities: ["Irrigation management"], success_outcomes: ["Stable crop performance"], location_country: "Netherlands" } }]);
    if (url.includes("/rest/v1/role_blueprints") && method === "GET") return response(options.blueprintRows || [{ id: "77777777-6666-4555-8444-333333333333", blueprint_id: "greenhouse-grower-nl", version: "1.0.0", role_family: "greenhouse production", role_aliases: ["Senior Grower"], seniority: "senior", work_country: "Netherlands", language: "en", status: "approved", enabled: true, reviewer_id: "reviewer-01", reviewed_at: "2026-12-01T00:00:00Z", expires_at: "2027-12-01T00:00:00Z", blueprint_json: { responsibilities: ["Manage irrigation"], success_outcomes: ["Stable crop performance"], competencies: [{ skill_key: "irrigation_management", name: "Irrigation management", weight: 5, critical: true, minimum_levels: { theory: 3, reasoning: 3, practical: 3, responsibility: 3 } }] } }]);
    if (url.includes("/auth/v1/admin/users/")) return response({ email: "candidate@example.test", user_metadata: { jtd_profile: { profileFirstName: "Test", profileLastName: "Candidate" } } });
    if (url.includes("/rest/v1/match_candidates") && method === "GET") return response(options.matchRows || [{ id: "55555555-4444-4333-8222-111111111110", candidate_user_id: "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff", match_run_id: "66666666-5555-4444-8333-222222222222", fit_band: "promising", evidence_coverage: 1 }]);
    if (url.includes("/rest/v1/match_runs") && method === "GET") return response(options.matchOwned === false ? [] : [{ id: "66666666-5555-4444-8333-222222222222", employer_need_id: "99999999-8888-4777-8666-555555555555" }]);
    if (url.includes("/rest/v1/candidate_invitations") && method === "GET") return response(options.invitationRows || (url.includes("candidate_user_id=eq.") ? [{ id: "44444444-3333-4222-8111-000000000000", employer_user_id: userId, employer_need_id: "99999999-8888-4777-8666-555555555555", status: "pending", message: "Interview invitation", created_at: "2026-12-19T00:00:00Z", identity_shared_at: null }] : []));
    if (url.includes("/rest/v1/candidate_invitations") && method === "POST") return response([{ id: "44444444-3333-4222-8111-000000000000", status: "pending", ...JSON.parse(init.body) }], 201);
    if (url.includes("/rest/v1/candidate_invitations") && method === "PATCH") return response([{ id: "44444444-3333-4222-8111-000000000000", status: JSON.parse(init.body).status || "accepted", identity_shared_at: JSON.parse(init.body).identity_shared_at }]);
    if (url.includes("/rest/v1/match_runs") && method === "POST") return response([{ id: "66666666-5555-4444-8333-222222222222" }], 201);
    if (url.includes("/rest/v1/match_runs") && method === "PATCH") return response({ ok: true });
    if (url.includes("/rest/v1/match_candidates") && method === "POST") return response(JSON.parse(init.body).map((x, i) => ({ id: "55555555-4444-4333-8222-11111111111" + i, candidate_user_id: x.candidate_user_id })), 201);
    if (url.includes("/rpc/jtd_begin_employer_turn")) return response(options.employerBeginResult || { employer_need_id: "99999999-8888-4777-8666-555555555555", history: [{ role: "user", content: "We need a senior grower." }], status: "pending", reply: null, replayed: false });
    if (url.includes("/rpc/jtd_complete_employer_turn")) return response({ employer_need_id: "99999999-8888-4777-8666-555555555555", reply: "What outcome matters most?", replayed: false });
    if (url.includes("/rpc/jtd_set_candidate_discovery_consent")) return response({ discoverable: JSON.parse(init.body).p_discoverable, scope: "capability_summary_only", consent_version: "1.0" });
    if (url.includes("/rpc/jtd_decide_candidate_invitation")) {
      const body = JSON.parse(init.body);
      if (body.p_share_identity && Array.isArray(options.consentRows) && options.consentRows.length === 0) return response({ code: "42501", message: "discovery consent is not active" }, 403);
      return response({ status: body.p_decision === "accept" ? "accepted" : "declined", identity_shared: body.p_share_identity });
    }
    if (url.includes("/rpc/jtd_begin_interview_turn")) {
      if (options.beginStatus) return response({ message: "denied" }, options.beginStatus);
      return response(options.beginResult || {
        session_id: sessionId,
        history: [{ role: "user", content: candidateAnswer }],
        status: "pending",
        reply: null,
        replayed: false
      });
    }
    if (url.includes("api.groq.com/openai/v1/chat/completions")) {
      groqCalls += 1;
      return response({
        choices: [{ message: { content: groqCalls === 1 ? "What changed after you adjusted the irrigation frequency?" : JSON.stringify(assessment) } }]
      });
    }
    if (url.includes("/rpc/jtd_complete_interview_turn")) {
      return response({ session_id: sessionId, reply: "What changed after you adjusted the irrigation frequency?", replayed: false });
    }
    if (url.includes("/rest/v1/interview_sessions")) {
      return options.sessionOwned === false ? response([]) : response([{ id: sessionId }]);
    }
    if (url.includes("/rest/v1/candidate_skill_assessments") && method === "POST") {
      return response([{ skill_key: "irrigation_management", practical_level: 3 }], 201);
    }
    if (url.includes("/rest/v1/candidate_skill_assessments") && method === "GET") {
      if (url.includes("user_id=in.")) return response(options.matchAssessmentRows || [{
        user_id: "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff", skill_key: "irrigation_management", skill_name: "Irrigation management",
        theory_level: 3, reasoning_level: 3, practical_level: 3, responsibility_level: 3, updated_at: "2026-12-18T10:00:00Z",
        evidence: ["theory","reasoning","practical","responsibility"].map(dimension => ({ dimension, quote: "Verified evidence for " + dimension, source_type: "past_work" }))
      }]);
      return response(options.assessmentRows || [{ skill_key: "irrigation_management", practical_level: 3 }]);
    }
    throw new Error("Unexpected mocked fetch: " + method + " " + url);
  };
  const context = vm.createContext({
    fetch: fetchMock,
    Request,
    Response,
    Headers,
    URL,
    URLSearchParams,
    console: { log() {}, warn() {}, error() {} }
  });
  new vm.Script(executable).runInContext(context);
  return { worker: context.__worker, calls, get groqCalls() { return groqCalls; } };
}

const env = {
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_ANON_KEY: "anon-test",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-test",
  GROQ_API_KEY: "groq-test",
  ASSETS: { fetch: async () => new Response("asset") }
};
const authHeaders = { Authorization: "Bearer verified-user-token", "Content-Type": "application/json" };

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/interview", {
    method: "POST", headers: authHeaders,
    body: JSON.stringify({ message: candidateAnswer, sessionId: null, idempotencyKey: "candidate-turn-key-0001" })
  }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.sessionId, sessionId);
  assert.equal(data.reply, "What changed after you adjusted the irrigation frequency?");
  assert.equal(h.groqCalls, 2, "one conversation call and one evidence extraction call");
  const conversationCall = h.calls.find(x => x.url.includes("api.groq.com/openai/v1/chat/completions"));
  assert.ok(conversationCall.body.messages[0].content.includes("country or market where the target work will be performed"), "v2 prompt must clarify target work country before specialist assessment");
  assert.ok(conversationCall.body.messages[0].content.includes("validateReviewedSimulationScenario") && conversationCall.body.messages[0].content.includes("Do NOT initiate a hypothetical work simulation") && conversationCall.body.messages[0].content.includes("never invent scenario facts or planted technical errors"), "v2 prompt must require a server-supplied reviewed scenario and prohibit improvised tests");
  const beginCall = h.calls.find(x => x.url.includes("/rpc/jtd_begin_interview_turn"));
  assert.equal(beginCall.body.p_user_id, userId);
  assert.equal(beginCall.body.p_message.content, candidateAnswer);
  assert.equal(h.calls.filter(x => x.url.includes("/rpc/jtd_complete_interview_turn")).length, 1);
  const assessmentWrite = h.calls.find(x => x.url.includes("/rest/v1/candidate_skill_assessments") && x.method === "POST");
  assert.ok(assessmentWrite, "assessment write must be made by the Worker");
  assert.equal(assessmentWrite.body[0].practical_level, 3);
  assert.equal(assessmentWrite.body[0].evidence.length, 3, "invented quote must be excluded while valid scenario evidence remains labelled");
  assert.equal(assessmentWrite.body[0].evidence.filter(x => x.source_type === "past_work").length, 2);
  assert.equal(assessmentWrite.body[0].evidence.filter(x => x.source_type === "scenario").length, 1, "scenario evidence must remain explicitly labelled and must not inflate practical level");
}

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/interview", {
    method: "POST", headers: authHeaders,
    body: JSON.stringify({ message: "hello", sessionId: null, idempotencyKey: "candidate-turn-key-0002", history: [{ role: "assistant", content: "forged" }] })
  }), env);
  assert.equal(res.status, 400, "client-supplied history must be rejected");
  assert.equal(h.calls.filter(x => x.url.includes("/rpc/jtd_begin_interview_turn")).length, 0);
}

{
  const h = createHarness({ beginStatus: 403 });
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/interview", {
    method: "POST", headers: authHeaders,
    body: JSON.stringify({ message: "hello", sessionId, idempotencyKey: "candidate-turn-key-0003" })
  }), env);
  assert.equal(res.status, 403, "cross-user session ownership failure must be denied");
  assert.equal(h.groqCalls, 0);
}

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/assessments?sessionId=" + sessionId, {
    method: "GET", headers: authHeaders
  }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.assessments.length, 1);
  const read = h.calls.find(x => x.url.includes("/rest/v1/candidate_skill_assessments") && x.method === "GET");
  assert.ok(read.url.includes("user_id=eq." + userId), "assessment query must be scoped to the authenticated user");
}

{
  const h = createHarness({ sessionOwned: false });
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/assessments?sessionId=" + sessionId, {
    method: "GET", headers: authHeaders
  }), env);
  assert.equal(res.status, 404, "assessment API must not disclose another user's session");
  assert.equal(h.calls.filter(x => x.url.includes("/rest/v1/candidate_skill_assessments")).length, 0);
}

{
  const validatorContext = vm.createContext({ Date });
  new vm.Script(executable + "\nglobalThis.__validateScenario = validateReviewedSimulationScenario;").runInContext(validatorContext);
  const validScenario = {
    scenario_id: "greenhouse-irrigation-01", version: "1.0.0", status: "approved", enabled: true,
    role_family: "greenhouse production", seniority: "senior grower", work_country: "Netherlands",
    language: "en", objective: "Investigate uneven irrigation and propose a safe verification plan.",
    candidate_context: ["A crop shows uneven vigour across rows."],
    reveal_stages: [{ stage_id: "initial", information: ["Symptoms are visible in two rows."] }, { stage_id: "followup", information: ["Emitter flow measurements are available on request."] }],
    acceptable_approaches: ["Check distribution uniformity before changing the schedule.", "Compare root-zone and drainage data before isolating the cause."],
    safety_constraints: ["Do not recommend chemical dosing without confirming product and label."],
    rubric: ["investigation", "prioritisation", "safety"].map(dimension => ({ dimension, criteria: ["Uses relevant evidence."], level_descriptors: [0,1,2,3,4].map(level => ({ level, description: "Descriptor for level " + level })) })),
    review: { reviewer_id: "reviewer-01", reviewed_at: "2026-12-01T00:00:00Z", expires_at: "2027-12-01T00:00:00Z" }
  };
  const validate = validatorContext.__validateScenario;
  assert.equal(validate(validScenario, Date.parse("2026-12-19T00:00:00Z")).valid, true, "reviewed scenario with multiple valid approaches should pass");
  assert.equal(validate({ ...validScenario, status: "draft" }).valid, false, "draft scenarios must be rejected");
  assert.equal(validate({ ...validScenario, review: { ...validScenario.review, reviewed_at: "2027-01-01T00:00:00Z" } }, Date.parse("2026-12-19T00:00:00Z")).valid, false, "future-dated scenario reviews must be rejected");
  assert.equal(validate({ ...validScenario, review: { ...validScenario.review, expires_at: "2026-01-01T00:00:00Z" } }, Date.parse("2026-12-19T00:00:00Z")).valid, false, "expired reviews must be rejected");
  assert.equal(validate({ ...validScenario, rubric: [] }).valid, false, "missing rubric must be rejected");
  assert.equal(validate({ ...validScenario, controlled_error_test: { enabled: true, planted_error: "error" } }).valid, false, "expert-error tests need their own complete review");
}


{
  const ctx = vm.createContext({ Date });
  new vm.Script(executable + "\nglobalThis.__validateBlueprint = validateRoleBlueprint; globalThis.__evaluateBlueprint = evaluateCandidateAgainstRoleBlueprint;").runInContext(ctx);
  const blueprint = {
    blueprint_id: "greenhouse-grower-nl", version: "1.0.0", status: "approved", enabled: true,
    role_family: "greenhouse production", seniority: "senior grower", work_country: "Netherlands", language: "en",
    responsibilities: ["Manage irrigation strategy", "Supervise crop execution"],
    success_outcomes: ["Stable crop performance", "Consistent irrigation uniformity"],
    competencies: [{
      skill_key: "irrigation_management", name: "Irrigation management", weight: 5, critical: true,
      minimum_levels: { theory: 3, reasoning: 4, practical: 3, responsibility: 3 }
    }],
    review: { reviewer_id: "reviewer-01", reviewed_at: "2026-12-01T00:00:00Z", expires_at: "2027-12-01T00:00:00Z" }
  };
  const validate = ctx.__validateBlueprint, evaluate = ctx.__evaluateBlueprint;
  assert.equal(validate(blueprint, Date.parse("2026-12-19T00:00:00Z")).valid, true, "complete reviewed role blueprint should pass");
  assert.equal(validate({ ...blueprint, status: "draft" }).valid, false, "draft role blueprints must be rejected");
  assert.equal(validate({ ...blueprint, review: { ...blueprint.review, reviewed_at: "2027-01-01T00:00:00Z" } }, Date.parse("2026-12-19T00:00:00Z")).valid, false, "future-dated role reviews must be rejected");
  assert.equal(validate({ ...blueprint, competencies: [{ ...blueprint.competencies[0], minimum_levels: { theory: 3 } }] }).valid, false, "incomplete competency requirements must be rejected");
  const result = evaluate(blueprint, [{
    skill_key: "irrigation_management", theory_level: 3, reasoning_level: 4, practical_level: 3, responsibility_level: 3,
    evidence: [
      { dimension: "theory", quote: "A verified theory evidence quote.", source_type: "past_work" },
      { dimension: "reasoning", quote: "A verified reasoning scenario quote.", source_type: "scenario" },
      { dimension: "practical", quote: "Scenario cannot prove practical execution.", source_type: "scenario" },
      { dimension: "practical", quote: "A verified practical past-work quote.", source_type: "past_work" },
      { dimension: "responsibility", quote: "A verified responsibility past-work quote.", source_type: "past_work" }
    ]
  }]);
  assert.equal(result.status, "provisional");
  assert.equal(result.score, 100);
  assert.equal(result.coverage, 1);
  assert.deepEqual(Array.from(result.critical_gaps), []);
  const insufficient = evaluate(blueprint, [{
    skill_key: "irrigation_management", theory_level: 4, reasoning_level: 4, practical_level: 4, responsibility_level: 4,
    evidence: [{ dimension: "reasoning", quote: "A scenario reasoning response.", source_type: "scenario" }, { dimension: "practical", quote: "Scenario only.", source_type: "scenario" }]
  }]);
  assert.equal(insufficient.status, "provisional");
  assert.equal(insufficient.coverage, 0.25, "scenario evidence must not count for past practical/responsibility requirements");
  assert.equal(insufficient.competencies[0].dimensions.practical.status, "unassessed");
  assert.equal(insufficient.competencies[0].dimensions.responsibility.status, "unassessed");
  assert.equal(evaluate(blueprint, []).score, null, "missing evidence must remain unscored rather than becoming zero");
}


{
  const ctx = vm.createContext({ Date });
  new vm.Script(executable + "\nglobalThis.__evaluateTwoSidedFit = evaluateTwoSidedFit;").runInContext(ctx);
  const evaluateFit = ctx.__evaluateTwoSidedFit;
  const blueprint = {
    blueprint_id: "greenhouse-grower-nl", version: "1.0.0", status: "approved", enabled: true,
    role_family: "greenhouse production", seniority: "senior grower", work_country: "Netherlands", language: "en",
    responsibilities: ["Manage irrigation strategy"], success_outcomes: ["Stable crop performance"],
    competencies: [{ skill_key: "irrigation_management", name: "Irrigation management", weight: 5, critical: true,
      minimum_levels: { theory: 3, reasoning: 3, practical: 3, responsibility: 3 } }],
    review: { reviewer_id: "reviewer-01", reviewed_at: "2026-12-01T00:00:00Z", expires_at: "2027-12-01T00:00:00Z" }
  };
  const brief = { ready: true, business_challenge: "Recurring irrigation inconsistency", responsibilities: ["Manage irrigation"],
    required_capabilities: ["Irrigation management"], success_outcomes: ["Stable crop performance"] };
  const evidence = [{ skill_key: "irrigation_management", theory_level: 3, reasoning_level: 3, practical_level: 3, responsibility_level: 3,
    evidence: ["theory","reasoning","practical","responsibility"].map(dimension => ({ dimension, quote: "Evidence quote for " + dimension, source_type: "past_work" })) }];
  const fit = evaluateFit({ employerBrief: brief, blueprint, assessments: evidence });
  assert.equal(fit.status, "provisional_fit");
  assert.equal(fit.capability_fit_band, "promising");
  assert.equal(fit.capability_fit, 100);
  assert.equal(fit.non_capability_fit.location, "not_assessed", "unverified non-capability dimensions must remain explicitly unassessed");
  const notReady = evaluateFit({ employerBrief: { ...brief, ready: false }, blueprint, assessments: evidence });
  assert.equal(notReady.status, "not_matchable", "incomplete employer briefs must not be matched");
  const noBlueprint = evaluateFit({ employerBrief: brief, blueprint: { ...blueprint, status: "draft" }, assessments: evidence });
  assert.equal(noBlueprint.status, "not_matchable", "unreviewed role blueprints must not be used for matching");
  const missingEvidence = evaluateFit({ employerBrief: brief, blueprint, assessments: [] });
  assert.equal(missingEvidence.capability_fit_band, "insufficient_evidence");
  assert.equal(missingEvidence.capability_fit, null);
  const partialEvidence = evaluateFit({ employerBrief: brief, blueprint, assessments: [{
    skill_key: "irrigation_management", reasoning_level: 4,
    evidence: [{ dimension: "reasoning", quote: "A verified reasoning example.", source_type: "past_work" }]
  }] });
  assert.equal(partialEvidence.capability_fit, null, "low-coverage provisional scores must not be presented as a fit score");
  const unmappedRequirement = evaluateFit({ employerBrief: { ...brief, required_capabilities: ["Irrigation management", "Unmapped specialist task"] }, blueprint, assessments: [{
    skill_key: "irrigation_management", theory_level: 3, reasoning_level: 3, practical_level: 3, responsibility_level: 3,
    evidence: ["theory","reasoning","practical","responsibility"].map(dimension => ({ dimension, quote: "Evidence for " + dimension, source_type: "past_work" }))
  }] });
  assert.equal(unmappedRequirement.capability_fit_band, "gaps_identified", "unmapped employer requirements must not be labelled a promising match");
  assert.ok(unmappedRequirement.reason_codes.includes("employer_requirements_need_blueprint_mapping"));
}

{
  const h = createHarness();
  const consent = await h.worker.fetch(new Request("https://worker.test/api/v2/discovery-consent", { method: "POST", headers: authHeaders, body: JSON.stringify({ discoverable: true }) }), env);
  const data = await consent.json();
  assert.equal(consent.status, 200);
  assert.equal(data.consent.discoverable, true);
  const saved = h.calls.find(x => x.url.includes("/rpc/jtd_set_candidate_discovery_consent"));
  assert.equal(saved.body.p_discoverable, true);
}

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/matches/run", { method: "POST", headers: authHeaders, body: JSON.stringify({ employerNeedId: "99999999-8888-4777-8666-555555555555" }) }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.matches.length, 1);
  assert.equal(data.matches[0].fitBand, "promising");
  assert.ok(data.matches[0].candidateRef);
  assert.equal("candidateUserId" in data.matches[0], false, "candidate user ID must never be returned");
  assert.equal(JSON.stringify(data).includes("Verified evidence for"), false, "raw evidence quotes must never be disclosed to employers");
}

{
  const h = createHarness({ consentRows: [] });
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/matches/run", { method: "POST", headers: authHeaders, body: JSON.stringify({ employerNeedId: "99999999-8888-4777-8666-555555555555" }) }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.matches.length, 0);
  assert.equal(data.status, "insufficient_data");
  assert.equal(h.calls.some(x => x.url.includes("/rest/v1/candidate_skill_assessments") && x.url.includes("user_id=in.")), false, "assessment data must not be queried when no candidates opted in");
}

{
  const h = createHarness({ employerNeeds: [{ id: "99999999-8888-4777-8666-555555555555", status: "draft", hiring_brief: { ready: false } }] });
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/matches/run", { method: "POST", headers: authHeaders, body: JSON.stringify({ employerNeedId: "99999999-8888-4777-8666-555555555555" }) }), env);
  assert.equal(res.status, 409, "incomplete employer briefs must be rejected before matching");
}


{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/invitations/create", { method: "POST", headers: authHeaders, body: JSON.stringify({ candidateRef: "55555555-4444-4333-8222-111111111110", message: "Please meet us." }) }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.status, "pending");
  const saved = h.calls.find(x => x.url.includes("/rest/v1/candidate_invitations") && x.method === "POST");
  assert.equal(saved.body.candidate_user_id, "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff");
  assert.equal(saved.body.identity_shared_at, undefined, "employer invitation must not disclose identity");
}

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/invitations/decision", { method: "POST", headers: authHeaders, body: JSON.stringify({ invitationId: "44444444-3333-4222-8111-000000000000", decision: "accept", shareIdentity: true }) }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.status, "accepted");
  assert.equal(data.identityShared, true);
  assert.ok(h.calls.some(x => x.url.includes("/rpc/jtd_decide_candidate_invitation") && x.body.p_share_identity === true), "identity release must be handled by the atomic consent-checking RPC");
}

{
  const h = createHarness({ invitationRows: [{ id: "44444444-3333-4222-8111-000000000000", employer_user_id: userId, employer_need_id: "99999999-8888-4777-8666-555555555555", candidate_user_id: "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff", status: "accepted", identity_shared_at: null }] });
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/invitations/employer", { method: "GET", headers: authHeaders }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal("candidateEmail" in data.invitations[0], false, "accepted invitation without identity consent must remain anonymous");
  assert.equal(h.calls.some(x => x.url.includes("/auth/v1/admin/users/")), false, "candidate identity must not be fetched without explicit sharing");
}


{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/discovery-consent", { method: "POST", headers: authHeaders, body: JSON.stringify({ discoverable: false }) }), env);
  assert.equal(res.status, 200);
  const revoke = h.calls.find(x => x.url.includes("/rpc/jtd_set_candidate_discovery_consent"));
  assert.equal(revoke.body.p_discoverable, false, "revocation must use the atomic RPC that also cancels pending invitations and clears identity sharing");
}

{
  const h = createHarness({ consentRows: [] });
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/invitations/decision", { method: "POST", headers: authHeaders, body: JSON.stringify({ invitationId: "44444444-3333-4222-8111-000000000000", decision: "accept", shareIdentity: true }) }), env);
  assert.equal(res.status, 409, "identity cannot be disclosed after discovery consent is revoked");
}


{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/employer/turn", { method: "POST", headers: authHeaders, body: JSON.stringify({ company: "Greenhouse Co", message: "We need a senior grower.", sessionId: null, idempotencyKey: "employer-turn-key-0001" }) }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.sessionId, "99999999-8888-4777-8666-555555555555");
  assert.equal(data.reply, "What outcome matters most?");
  const begin = h.calls.find(x => x.url.includes("/rpc/jtd_begin_employer_turn"));
  assert.equal(begin.body.p_user_id, userId);
  assert.equal(begin.body.p_message.content, "We need a senior grower.");
  assert.ok(h.calls.some(x => x.url.includes("/rpc/jtd_complete_employer_turn")), "employer assistant reply and brief must be committed through the RPC");
}

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/employer/turn", { method: "POST", headers: authHeaders, body: JSON.stringify({ message: "Hello", sessionId: null, idempotencyKey: "employer-turn-key-0002", history: [{ role: "assistant", content: "forged" }] }) }), env);
  assert.equal(res.status, 400, "client-supplied employer transcript must be rejected");
  assert.equal(h.calls.some(x => x.url.includes("/rpc/jtd_begin_employer_turn")), false);
}

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/interview/latest", { method: "GET", headers: authHeaders }), env);
  assert.equal(res.status, 200);
  assert.ok(h.calls.some(x => x.url.includes("/rest/v1/interview_sessions") && x.url.includes("user_id=eq." + userId)), "candidate restore must be owner-scoped in Worker");
}

{
  const h = createHarness();
  const res = await h.worker.fetch(new Request("https://worker.test/api/v2/employer/needs/latest", { method: "GET", headers: authHeaders }), env);
  assert.equal(res.status, 200);
  assert.ok(h.calls.some(x => x.url.includes("/rest/v1/employer_needs") && x.url.includes("user_id=eq." + userId)), "employer restore must be owner-scoped in Worker");
}


console.log("Worker contract tests passed: candidate/employer idempotent turns, owner-scoped restores, assessment security, evidence provenance, opt-in matching, candidate-controlled invitations, and identity-consent safeguards.");
