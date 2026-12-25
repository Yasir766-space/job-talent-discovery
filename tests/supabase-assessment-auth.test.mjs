import test from "node:test";
import assert from "node:assert/strict";
import { createAssessmentDbHeaders, hasAssessmentSecret } from "../src/supabase-assessment-auth.mjs";

test("assessment secret readiness requires the modern Supabase secret-key prefix", () => {
  assert.equal(hasAssessmentSecret({ SUPABASE_SECRET_KEY: "sb_secret_test-key" }), true);
  assert.equal(hasAssessmentSecret({ SUPABASE_SECRET_KEY: "eyJhbGciOi..." }), false);
  assert.equal(hasAssessmentSecret({}), false);
});

test("privileged assessment headers contain only the server secret apikey", () => {
  const headers = createAssessmentDbHeaders({ SUPABASE_SECRET_KEY: "sb_secret_test-key" });
  assert.deepEqual(headers, {
    apikey: "sb_secret_test-key",
    "Content-Type": "application/json"
  });
  assert.equal("Authorization" in headers, false);
});

test("missing assessment secret disables privileged writes", () => {
  assert.equal(createAssessmentDbHeaders({}), null);
});
