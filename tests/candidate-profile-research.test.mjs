import assert from "node:assert/strict";
import test from "node:test";
import { buildCandidateProfile } from "../src/candidate-profile.mjs";
import {
  buildRoleResearchQuery,
  normalizeRoleResearchResults,
  roleResearchProfileKey,
  shouldResearchRole,
  researchRole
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
