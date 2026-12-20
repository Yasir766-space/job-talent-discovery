# Test rollout checklist — 20 December 2026

## Verified in the isolated test environment

- Supabase project: `jtd-test` (`exgfcxsqkfwtjeyhgkos`, region `eu-west-1`).
- `candidate_answer_assessments` exists with per-turn uniqueness, score/dimension bounds, and a foreign key to the candidate's interview session and Auth user.
- Row-level security is enabled. Read/insert/update policies scope rows to `auth.uid() = user_id`.
- Direct `anon` table access is revoked. Authenticated candidate sessions (including Supabase anonymous-auth sessions, which use the authenticated database role) can access only their own rows.
- The public RPC execute privilege was revoked from `rls_auto_enable()`; PostgreSQL event triggers still invoke their handler internally.
- The primary Supabase project was not changed.

## Android OAuth callback

The Android app now uses the custom callback:

`com.jobtalentdiscovery.app://login-callback/`

The app bundle registers this scheme and host, opens the OAuth provider in the Capacitor Browser, receives the deep link, and exchanges the PKCE code (or returned session tokens). Google is linked to the existing anonymous candidate account with `auth.linkIdentity`, preserving the existing user ID and interview ownership.

**One dashboard setting still requires confirmation:** in the TEST Supabase project's Authentication → URL Configuration → Additional Redirect URLs, add the exact callback above (or the matching scheme wildcard `com.jobtalentdiscovery.app://**`). The Google OAuth provider must also be enabled for the TEST project. The Google Cloud OAuth client's authorized redirect URI remains the Supabase callback URL shown by the Google provider settings; it is not the Android custom scheme.

## Validation boundary

GitHub Actions validates the bundled UI JavaScript, Worker syntax, Android deep-link configuration and architecture assertions, then builds the APK. These checks do not replace a real Android-device test of Google account linking or a live candidate interview. Do not promote this test configuration or database migration to production without a separate review.


## AI orchestration v1 — test-only rollout

- [x] Architecture/provider gateway and candidate decision contract implemented on `feature/ai-orchestration-v1`.
- [x] Structured candidate memory migration applied to the `jtd-test` project only.
- [x] Verify `interview_sessions` RLS remains enabled and owner-scoped before deploying.
- [ ] Wait for architecture validation, memory unit tests, and Android CI to pass on the latest feature-branch commit.
- [ ] In GitHub Actions, manually run **Deploy Cloudflare Test Worker** from `feature/ai-orchestration-v1`. The workflow refuses other branches and verifies Wrangler target `job-talent-discovery-admin-test`.
- [ ] Use the existing test APK after the Worker deployment; the app API response remains backward-compatible and no Android UI change is required for this AI-only phase.
- [ ] Retry the same saved turn after simulating a lost response; verify the Worker returns the original reply and does not ask a new question.
- [ ] Test: normal complete answer, ambiguous technical claim, contradiction, greeting/non-answer, short sufficient answer, hypothetical scenario, correction of model misunderstanding, repeated answer, Persian/English language switching.
- [ ] Verify each assessed answer has a score and exact evidence, clarification does not advance to a new topic, and the same orchestrator supplies the next reply.
- [ ] Confirm the stored `interview_state` retains earlier evidence, excludes unresolved latest answers from positive skill evidence, and remains private under RLS.
- [ ] Before production, prevent candidates from directly modifying server-owned assessment and memory fields; configure a server-only write path and keep service-role credentials out of the app.
- [ ] Do not merge this draft PR into the test branch or promote to main until live interview tests and a separate review pass.
