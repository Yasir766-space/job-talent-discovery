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


## Candidate profile, role research and claim review — test-only

- The Worker now builds an evidence-backed candidate profile from role, specialty, years/level of experience, industry, work setting, work/target country, responsibilities, decision authority, team/work scale and achievements.
- Role research runs once after a role is identified or materially changes. It uses the Cloudflare Workers AI `AI.websearch()` binding through the default AI Gateway, requests up to five results, and stores source titles, HTTPS URLs, domains, descriptions and retrieval time in the interview session's structured memory.
- The AI Gateway must have credits or a configured search-provider key. If search is unavailable, the Worker records that explicitly and must not pretend research occurred.
- If the orchestrator flags an unfamiliar or disputed technical claim, the Worker performs one targeted search for that claim and stores the result for the next assessment turn. Obvious email addresses, phone numbers and URLs are removed from the search query.
- Candidate-to-candidate contradictions, externally contradicted technical claims, and unfamiliar/unverified methods are separate categories. Absence of a search result is not proof of error. Domain labels are only source-type hints, not proof that a source is authoritative.
- The bounded model context retains up to 100 recent messages so earlier corrections and contradictions are less likely to disappear from the model's view.

## Required live interview checks

- [ ] Start with a candidate introduction that includes a senior role, years of experience, specialty and real responsibilities. Confirm the profile is saved before specialist questions begin.
- [ ] Confirm the system does not ask beginner definitions after the candidate has already named advanced responsibilities.
- [ ] Confirm the role research checkpoint records real sources and that the same role/country profile is not searched again on every turn.
- [ ] Confirm that changing the target country or role triggers a new role research pass.
- [ ] Give an unfamiliar but plausible practical method. Confirm a targeted claim search runs, the answer is marked unverified rather than false when evidence is absent, and a respectful clarification is asked.
- [ ] Give a claim that directly conflicts with an earlier candidate statement. Confirm the two exact statements are recorded as a candidate contradiction, separate from external technical-error classification.
- [ ] Confirm an unavailable search service is reported as unavailable and never presented as completed research.
- [ ] Confirm no search query or candidate answer text is exposed in telemetry; only bounded source metadata is recorded.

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
