import assert from "node:assert/strict";
import test from "node:test";
import { buildCandidateProfile } from "../src/candidate-profile.mjs";
import { createEmptyInterviewState, mergeInterviewState, normalizeInterviewState } from "../src/interview-state.mjs";
import {
  buildRoleResearchQuery,
  buildClaimResearchQuery,
  normalizeClaimResearchKey,
  normalizeRoleResearchResults,
  roleResearchProfileKey,
  shouldResearchRole,
  researchRole,
  researchCandidateClaim
} from "../src/role-research.mjs";

test("builds a professional profile from evidence-backed candidate context and skills", () => {
  const profile = buildCandidateProfile({
    candidate_context: {
      current_work: { value: "Hydroponic greenhouse head grower" },
      specialty: { value: "Tomato and cucumber production" },
      years_experience: { value: "14 years" },
      target_country: { value: "Australia" },
      responsibilities: [{ value: "Climate and fertigation management" }],
      decision_authority: { value: "Production decisions" }
    },
    skills: [{ skill_name: "VPD and climate control", involvement: "direct_execution" }]
  });
  assert.equal(profile.primary_role, "Hydroponic greenhouse head grower");
  assert.equal(profile.research_role, "Hydroponic greenhouse head grower");
  assert.equal(profile.years_experience, "14 years");
  assert.equal(profile.target_country, "Australia");
  assert.deepEqual(profile.responsibilities, ["Climate and fertigation management"]);
  assert.equal(profile.skill_areas[0].name, "VPD and climate control");
  assert.equal(profile.readiness, "usable");
});

test("does not invent a professional role when the candidate has not identified one", () => {
  const profile = buildCandidateProfile({ candidate_context: {}, skills: [] });
  assert.equal(profile.primary_role, "");
  assert.equal(profile.readiness, "not_identified");
  assert.ok(profile.missing_information.includes("professional_role"));
});

test("research query uses role and relevant country without candidate identity", () => {
  const profile = {
    research_role: "Industrial electrician",
    specialty: "Motor fault diagnosis",
    target_country: "Germany"
  };
  const query = buildRoleResearchQuery(profile);
  assert.match(query, /Industrial electrician/);
  assert.match(query, /Germany/);
  assert.doesNotMatch(query, /Yasir|email|phone/i);
});

test("role research is cached by role, specialty, industry and country", () => {
  const profile = { research_role: "Mechanic", specialty: "Petrol engines", target_country: "Germany" };
  const key = roleResearchProfileKey(profile);
  assert.equal(shouldResearchRole(profile, null), true);
  assert.equal(shouldResearchRole(profile, { profile_key: key, status: "completed" }), false);
  assert.equal(shouldResearchRole({ ...profile, target_country: "Australia" }, { profile_key: key, status: "completed" }), true);
  assert.equal(shouldResearchRole(profile, { profile_key: key, status: "unavailable" }), false);
});

test("normalizes source URLs and classifies source type without calling unknown sources authoritative", () => {
  const result = normalizeRoleResearchResults({
    items: [
      { title: "Official occupational profile", url: "https://www.gov.uk/example?tracking=1", description: "Role duties" },
      { title: "Unknown blog", url: "http://example.com/post", description: "Not HTTPS" },
      { title: "Industry page", url: "https://example.org/page#section", description: "Industry detail" }
    ]
  }, { research_role: "Mechanic" }, "Mechanic roles", () => "2026-12-24T00:00:00.000Z");
  assert.equal(result.status, "completed");
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[0].url, "https://www.gov.uk/example");
  assert.equal(result.sources[0].source_quality, "government");
  assert.equal(result.sources[1].source_quality, "unclassified");
});

test("reports missing search binding instead of pretending research succeeded", async () => {
  const result = await researchRole({}, { research_role: "Mechanic" });
  assert.equal(result.status, "unavailable");
  assert.equal(result.error_code, "web_search_binding_unavailable");
});

test("persists expanded candidate profile fields and researched role sources in interview state", () => {
  const state = normalizeInterviewState({
    ...createEmptyInterviewState(),
    candidate_context: {
      current_work: { value: "Industrial electrician", evidence_quote: "I am an industrial electrician.", turn_index: 1 },
      specialty: { value: "Motor diagnostics", evidence_quote: "I diagnose motor faults.", turn_index: 1 },
      years_experience: { value: "12 years", evidence_quote: "I have 12 years of experience.", turn_index: 1 },
      target_country: { value: "Germany", evidence_quote: "I want to work in Germany.", turn_index: 1 }
    },
    role_research: {
      status: "completed",
      profile_key: "industrial electrician|motor diagnostics||germany",
      query: "Industrial electrician motor diagnostics Germany",
      researched_at: "2026-12-24T00:00:00.000Z",
      sources: [{ title: "Occupational profile", url: "https://www.gov.uk/occupational-profile?ref=x", domain: "www.gov.uk", description: "Duties and competencies", source_quality: "government" }]
    }
  });
  assert.equal(state.candidate_context.years_experience.value, "12 years");
  assert.equal(state.candidate_context.target_country.value, "Germany");
  assert.equal(state.role_research.sources[0].url, "https://www.gov.uk/occupational-profile");
  assert.equal(state.role_research.status, "completed");
});

test("records an earlier/later candidate contradiction using exact statements", () => {
  const history = [
    { role: "user", content: "I had no direct reports." },
    { role: "assistant", content: "What was your team responsibility?" },
    ...Array.from({ length: 37 }, (_, i) => [
      { role: "user", content: `Additional work detail ${i}.` },
      { role: "assistant", content: `Follow-up ${i}?` }
    ]).flat(),
    { role: "user", content: "I managed twelve people directly." }
  ];
  const state = mergeInterviewState(createEmptyInterviewState(), {
    phase: "context",
    current_focus: "team responsibility",
    context_updates: [],
    skill_updates: [],
    confirmed_facts: [],
    unverified_claims: [],
    contradictions: [{
      topic: "direct reports",
      earlier_quote: "I had no direct reports.",
      latest_quote: "I managed twelve people directly.",
      resolved: false
    }],
    open_questions: ["Clarify whether managed means direct reports or operational supervision."]
  }, {
    history,
    answerStatus: "needs_clarification",
    turnIndex: 39,
    previousQuestion: "How many people did you manage?",
    assistantReply: "Could you clarify whether they reported directly to you?"
  });
  assert.equal(state.contradictions.length, 1);
  assert.equal(state.contradictions[0].earlier_turn, 1);
  assert.equal(state.contradictions[0].latest_turn, 39);
  assert.equal(state.contradictions[0].resolved, false);
});

test("targeted claim research searches the disputed method without sending obvious personal identifiers", async () => {
  const calls = [];
  const env = {
    AI: {
      websearch: async args => {
        calls.push(args);
        return new Response(JSON.stringify({
          items: [{
            title: "Technical research result",
            url: "https://example.org/technical-method",
            description: "Independent evidence about the described method."
          }]
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
    }
  };
  const profile = { research_role: "Industrial electrician", specialty: "Motor diagnostics", target_country: "Germany" };
  const claim = "I use a different motor winding test; contact me at technician@example.com or +49 170 12345678.";
  const query = buildClaimResearchQuery(profile, claim);
  assert.match(query, /motor winding test/i);
  assert.match(query, /Industrial electrician/);
  assert.doesNotMatch(query, /technician@example.com|\+49 170 12345678/);
  const result = await researchCandidateClaim(env, profile, claim, { now: () => "2026-12-24T00:00:00.000Z" });
  assert.equal(result.status, "completed");
  assert.equal(result.sources.length, 1);
  assert.equal(result.claim_key, normalizeClaimResearchKey(claim));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].provider, "exa");
});

test("normalizes claim research history without treating unavailable searches as verified", () => {
  const state = normalizeInterviewState({
    ...createEmptyInterviewState(),
    claim_research: [{
      status: "unavailable",
      profile_key: "mechanic|||germany",
      claim_key: "unfamiliar method",
      claim_quote: "unfamiliar method",
      query: "mechanic unfamiliar method",
      researched_at: "2026-12-24T00:00:00.000Z",
      error_code: "web_search_http_error_402",
      sources: []
    }]
  });
  assert.equal(state.claim_research.length, 1);
  assert.equal(state.claim_research[0].status, "unavailable");
  assert.equal(state.claim_research[0].sources.length, 0);
});
