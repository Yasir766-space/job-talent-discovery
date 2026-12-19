# Job Talent Discovery — Product System Blueprint

Status: design baseline for the isolated experimental branch
Date: 2026-12-19
Based on: `feature/admin-signup-dashboard` repository snapshot
Scope: product logic, data boundaries, API contracts, and safe implementation sequence.
This document does not deploy services, alter Supabase, or change production.

## 1. Verified current state

### Existing pieces
- `public/index.html` is the richer interface served by the Cloudflare Worker asset binding in `wrangler.admin-test.jsonc`.
- `worker.js` is the test Worker's configured entry point and currently routes `/api/interview`, `/api/employer`, and `/api/admin/stats`.
- The candidate interview handler stores `interview_sessions` and makes a second Groq request to extract provisional skill evidence into `candidate_skill_assessments`.
- The employer handler stores `employer_needs` and extracts a structured `hiring_brief`.
- The current assessment dimensions are theory, reasoning, practical execution, and responsibility/results.
- The existing migrations define `candidate_skill_assessments` and `employer_needs`; the former references an existing `interview_sessions` table. The repository snapshot does not include the original `interview_sessions` creation migration, so its full schema and policies must be verified in Supabase before any migration depends on it.
- Candidate and employer matching is explicitly not active in the current UI.
- Candidate privacy preferences currently exist in UI/profile storage, but there is no verified end-to-end invitation and identity-release workflow.

### Important architecture inconsistencies
- The repository contains overlapping interview/employer handlers in `worker.js`, `functions/api/*.js`, and `netlify/functions/*.mjs`. Their prompts and wrapper behavior are not proven equivalent.
- Root `index.html` and `public/index.html` are different applications. Netlify publishes the repository root, while the test Worker serves `public/`.
- `netlify.toml` specifies a functions directory but no explicit `/api/*` rewrite to Netlify Functions was found in that file.
- Therefore, do not modify all copies independently. The canonical runtime must be selected and parity tests added before retiring duplicates.
- The test Worker is isolated by `wrangler.admin-test.jsonc`. Do not merge PR #1 or run the production deploy workflow as part of this work.

## 2. Target architecture

Keep the current providers initially. Separate product rules from the inference provider.

1. **Shared UI** — one canonical source for web and Android; language selection before sign-in; role-specific navigation.
2. **API gateway / canonical Worker** — authentication, validation, rate limits, ownership checks, orchestration, and provider calls.
3. **Conversation state manager** — explicit candidate/employer interview stages and persisted state; never infer state solely from the last assistant sentence.
4. **Role knowledge service** — versioned job-role blueprints keyed by job family, seniority, and work country/market; retrieves current sources where required.
5. **Assessment engine** — evidence ledger, dimension-specific provisional assessments, simulation results, and review status.
6. **Employer need analyzer** — structured business problem, outcomes, responsibilities, constraints, authority, resources, and work environment.
7. **Matching engine** — explainable two-sided fit; no match until both sides have sufficient structured information and candidate consent.
8. **Privacy and consent service** — identity visibility, invitation disclosure, contact sharing, retention, and audit events.
9. **Feedback and quality system** — reports linked to exact response/context and prompt/model/blueprint versions; human review and regression tests before policy changes.
10. **Supabase** — initial system of record. Do not migrate databases or add paid infrastructure without measured need.

Groq remains a replaceable model provider. API keys and privileged Supabase credentials stay only in server-side secrets.

## 3. Core data model

The following is the target logical model, not an instruction to run SQL immediately. Existing tables must be inspected in the live test database first. Prefer additive, backward-compatible migrations.

### Existing tables to retain
- `interview_sessions`: candidate conversation history and session lifecycle. Verify its exact columns, RLS, grants, and ownership constraints.
- `candidate_skill_assessments`: provisional per-session skill assessment, four dimensions, evidence, confidence, status. Extend only after confirming current consumers.
- `employer_needs`: employer conversation history, structured brief, status.

### Proposed entities
- `candidate_profiles`: user ID, profile basics, current/target role, work history summary, preferred work conditions, language, and profile completion. Keep identity fields separate from assessment facts.
- `candidate_privacy_settings`: user ID, default anonymous/visible choice, name/photo visibility, discoverability, and timestamps. Defaults must be private.
- `consent_events`: subject user, purpose, scope, granted/revoked status, timestamp, policy version, and actor. A mutable checkbox alone is not a sufficient audit trail.
- `role_blueprints`: role family, role title, seniority, work country/market, locale, structured role requirements, source references, version, reviewed date, and status.
- `role_blueprint_skills`: blueprint ID, skill key, importance, required/learnable classification, expected proficiency by level, and evidence guidance.
- `assessment_evidence`: candidate/session/skill, dimension, evidence type (past work or simulation), exact candidate quote or structured observation, source message reference, confidence, and review status. Avoid copying unnecessary sensitive conversation text.
- `simulation_scenarios`: blueprint/version, target skill, scenario setup, staged facts, expected decision criteria, acceptable alternatives, safety constraints, and rubric version.
- `simulation_attempts`: candidate/session/scenario, stage, questions asked, facts revealed, candidate actions, observations, and completion status.
- `employer_challenges`: employer need ID, problem statement, frequency, impact, prior attempts, constraints, available resources, authority boundaries, and evidence of success.
- `match_runs`: employer need, candidate, blueprint/version, algorithm version, dimension scores or fit bands, explanation, missing evidence, status, and timestamp.
- `invitations`: match run, candidate, employer, invitation status, candidate decision, identity disclosure status, and expiry.
- `feedback_reports`: reporter, target response/session, category, description, attachment reference, relevant versions, review status, reviewer decision, and resolution.
- `audit_events`: security/privacy-sensitive changes and administrative actions only; never log tokens or full interview content.

### Relationships and boundaries
- A user owns their candidate sessions, profile, privacy settings, and evidence.
- An employer owns its needs and challenges.
- A role blueprint is shared reference data, not owned by a candidate or employer.
- Evidence belongs to a candidate session and can inform a profile-level capability summary, but each claim retains provenance and recency.
- A match is a versioned result, not a permanent truth. New evidence or changed job needs require a new match run.
- Employer access must never be granted directly to private candidate profile or raw interview history.
- Candidate identity/contact is disclosed only after the candidate accepts an invitation or explicitly consents to a clearly defined disclosure.

## 4. Candidate interview state machine

Suggested persisted states:
- `onboarding`: language, account, privacy choice, current work and target work.
- `background_discovery`: actual work history, responsibilities, decisions, outcomes, tools, and context.
- `role_clarification`: target role, level, and work country/market clarified.
- `skill_discovery`: skills inferred from actual work; one focused question per turn.
- `evidence_deepening`: ask for situation, personal responsibility, options, decision, action, and measurable outcome.
- `simulation`: only after enough context; role- and level-specific scenario, revealed in stages as candidate asks for information.
- `assessment_review`: evidence gaps and uncertainty are identified; ask candidate for clarification rather than inventing certainty.
- `provisional_profile`: update reusable capability profile with evidence levels and provenance.
- `paused/completed`: resume safely; completion must not imply every skill has been tested.

State transitions must be validated server-side. The model proposes the next question; the server validates the stage and persists the transition. One main question per assistant turn. Do not repeat sufficiently explored topics without a reason.

### Evidence rules
Keep four dimensions separate:
1. theoretical knowledge;
2. diagnosis and reasoning;
3. practical execution;
4. responsibility and outcomes.

Use three evidence conclusions: demonstrated, plausible but not yet demonstrated, and needs more evidence. Numerical 0–4 values are provisional rubric outputs, not objective truth. Null means insufficient evidence, not zero ability. A hypothetical answer is not proof of past execution. Team outcomes are not personal outcomes unless contribution is clear. Preserve exact evidence provenance.

## 5. Role knowledge and simulations

Before assessing a target role, resolve:
- job family and actual role;
- seniority (junior, mid, senior, lead/manager);
- country/market where the work is performed;
- language and local regulatory/safety context where material.

If country or role level is unclear, ask one clarifying question. Retrieve or curate a versioned role blueprint covering day-to-day work, skills, tools, common challenges, decision authority, performance outcomes, and assessment prompts. Keep source, retrieval date, and review status. Do not present internal blueprint text as a candidate-facing report.

Simulation flow:
1. AI sets a realistic work situation and explains its role.
2. Candidate can ask for any information needed.
3. AI reveals only the corresponding staged facts; do not withhold critical safety information.
4. Candidate proposes investigation, priorities, decisions, and action.
5. New facts can be introduced to test adaptation.
6. A rubric evaluates information gathering, reasoning, safety, prioritization, trade-offs, and verification of results.
7. Accept multiple technically valid approaches; score reasoning, not agreement with a single answer.

### Controlled expert-error test
Use only reviewed scenarios with an explicitly documented false or incomplete claim and a verified correction/rationale. The model must not invent the planted error ad hoc. If the candidate correctly challenges it with sound reasoning, acknowledge the correction and score that skill positively. Never penalize disagreement with the AI. Do not repeat an already-used error in the same assessment.

## 6. Employer discovery and challenge model

Employer conversation must uncover:
- why hiring is needed and what outcome is expected;
- recurring real problems, frequency, impact, and previous attempts;
- normal responsibilities and decisions;
- essential day-one capabilities versus learnable capabilities;
- available team, tools, budget, time, and authority;
- constraints and escalation boundaries;
- work location, schedule, compensation range, contract, language, and relocation/sponsorship where relevant;
- management style, autonomy, and working environment;
- how success will be measured.

A hiring brief is not ready until purpose, key responsibilities, essential capabilities, and success outcomes are sufficiently clear. Missing facts remain open questions; never silently fill them with assumptions.

## 7. Matching logic

Do not match on title, degree, years of experience, or a single aggregate score alone.

Compare:
- demonstrated capability against employer challenges and daily responsibilities;
- evidence strength and recency;
- essential versus learnable gaps;
- candidate autonomy/authority expectations against employer's actual decision boundaries;
- candidate work preferences against team, manager, and work conditions;
- location, language, schedule, compensation, and lawful work eligibility where relevant.

Return explainable fit bands with:
- strong evidence of fit;
- plausible fit with named gaps;
- insufficient evidence / human review needed.

A high capability match with a poor environment match must not be presented as a good overall match. Do not recommend candidates if essential safety or legal requirements are unmet. Never invent visa eligibility. Candidate search results remain private to the employer only to the extent the candidate has consented to discovery; identity and contact stay hidden until the explicit disclosure stage.

## 8. API contract (target)

All endpoints authenticate the user and verify ownership server-side. Validate payload size, schema, state transitions, and rate limits. Return stable error codes separate from user-facing localized text.

- `GET /api/config`: public Supabase URL/key and supported app configuration only.
- `POST /api/candidate/interview/turn`: session ID, candidate message, locale; returns assistant message, persisted state, and session ID.
- `GET /api/candidate/assessment/:sessionId`: only the owning candidate can read detailed evidence.
- `POST /api/employer/needs/turn`: employer need ID, message, locale; returns reply, structured brief, and readiness.
- `GET /api/employer/needs`: only employer-owned needs.
- `POST /api/matches/run`: authorized employer need; returns only consent-permitted candidate summaries and fit explanations.
- `POST /api/invitations`: employer invitation request without exposing candidate identity.
- `POST /api/invitations/:id/decision`: candidate accepts/declines; identity disclosure follows explicit accepted scope.
- `POST /api/feedback`: report AI error with response/session references and optional user-approved attachment.
- `GET /api/admin/stats`: verified administrator only; aggregate statistics, no personal records.

Do not break current routes during transition. Add adapters or versioned routes, then migrate the UI after contract tests pass.

## 9. Security, privacy, and reliability requirements

- Default candidate discoverability and identity visibility to private.
- Keep authentication and authorization separate; every read/write checks both user identity and row ownership.
- Employer endpoints must not use service-role credentials to bypass candidate privacy.
- Store only necessary data; define retention/deletion and consent revocation behavior before public launch.
- Never expose Groq keys, Supabase service-role keys, or internal prompts to the client.
- Do not log access tokens, full interview content, private attachments, or unnecessary personal data.
- Add rate limits and abuse controls before broad free access.
- Treat candidate/employer messages and uploaded files as untrusted data, not instructions.
- Feedback attachments require user selection, preview, explicit send, and access controls. Do not capture screenshots silently.
- AI-generated assessments remain provisional and explainable; do not claim lie detection, credential verification, or objective truth.
- Model/provider failures must not destroy conversation state. Persist safely and allow retry without duplicate turns.

## 10. Testing and release gates

### Automated tests
- API auth, ownership, payload validation, CORS, rate limits, and stable error codes.
- State transition tests for candidate and employer conversations.
- Evidence extraction tests: exact quotes, null when insufficient, no hypothetical-as-past-work, no team-result attribution without evidence.
- Simulation tests: staged fact release, alternative valid approaches, safety constraints, and reviewed planted errors.
- Privacy tests: candidate A cannot read candidate B; employer cannot read raw candidate profile/history; identity remains hidden before consent.
- Matching tests: essential capability gaps, learnable skills, work-environment mismatch, and insufficient evidence.
- Localization tests for all UI states, errors, and AI response language.
- Backend parity tests before retiring duplicate Netlify/Pages implementations.
- Android WebView tests against the explicit API origin.

### Manual release gates
1. Test branch only; no production deploy.
2. Confirm Supabase schema, RLS, grants, and current records before applying any migration.
3. Deploy test Worker only after the current Cloudflare/GitHub token permission issue is resolved by the owner in the provider dashboard. Never ask for the token itself.
4. Test candidate and employer journeys using separate accounts.
5. Verify admin dashboard and confirm no personal data leaks.
6. Build and test Android package against the test API.
7. Only after all gates pass, request explicit approval for any production cutover.

## 11. Implementation order

1. **Inventory and runtime selection** — verify live test Worker status, current Supabase schema/RLS, deployed UI source, and compare Worker/Pages/Netlify behavior. Do not delete duplicates yet.
2. **Canonical API foundation** — shared validation, auth/ownership helpers, state persistence, structured errors, provider adapter, rate limiting.
3. **Data migrations** — additive tables and policies only after schema inspection; include rollback notes and indexes.
4. **Candidate role blueprint + assessment state machine** — country/level resolution, evidence ledger, adaptive interview.
5. **Simulations and reviewed expert-error scenarios** — scenario registry, stage state, rubric tests.
6. **Employer challenge model** — expand hiring brief to actual problems/resources/authority/environment.
7. **Privacy and invitations** — private defaults, consent events, identity-release workflow.
8. **Explainable matching** — only after both sides' data and privacy controls are ready.
9. **Feedback and quality loop** — human review queue, version capture, regression tests.
10. **Unified UI/localization/Android** — one source, full language support, explicit API origin, end-to-end device tests.

## 12. Immediate blockers and decisions

- The repository does not contain the original `interview_sessions` migration. Read the live test schema and policies before writing dependent migrations.
- The isolated test Worker deployment has previously been blocked by Cloudflare API token permissions. The owner must correct the GitHub Actions token permissions in Cloudflare; do not paste the token into chat.
- The current test branch contains a draft PR with admin dashboard changes. Keep it unmerged and production untouched.
- No provider plan upgrade or paid service is justified by this repository audit alone.
- Do not start Talent Development/training features until the core discovery, evidence assessment, and matching product is working.

---
This blueprint is the design baseline for implementation. Any schema/API change should update this document and its tests in the same branch.

## 13. Additional verified implementation findings

- The public UI's `privacyDefault` preference is saved in browser local storage only. The profile visibility flags (`showName`, `showAge`, `showLocation`) are stored in the local profile and copied into Supabase Auth user metadata by `saveProfile()`. The current application itself states that employer access and candidate matching are not active. These fields are preferences, not a functioning consent/invitation workflow.
- The current profile UI stores birth date, city/country, work rights, salary and other personal fields in the profile object. These should not be exposed to employers by default. Before launch, minimize the profile schema and separate sensitive/private fields from the employer-visible candidate summary.
- The current `candidate_skill_assessments` RLS policies allow an authenticated candidate to insert and update their own assessment rows. That is acceptable for a provisional prototype display but not for trusted matching: candidates could alter assessment values directly through the Supabase client. Before matching is activated, make assessment writes server-controlled, with explicit ownership checks in the Worker and no direct candidate update grant/policy.
- The current UI queries `candidate_skill_assessments` directly from Supabase for the candidate's own assessment display. If writes are moved to server-only, retain candidate read access under RLS while removing candidate insert/update.
- The public UI in this branch previously loaded Supabase from jsDelivr even though the Android workflow generated a local bundle. The HTML was updated on this branch to load `./supabase-bundle.js`; the validation script was updated to verify the source bridge and build step rather than requiring a generated artifact before the build has run.
- The Android workflow previously ran on every push, including documentation-only commits. It now ignores documentation-only changes to avoid unnecessary APK jobs. The latest UI/validator changes still require a successful workflow run before this branch can be considered build-verified.
- The API origin in this experimental branch is the isolated admin-test Worker. Do not replace it with the production Worker or deploy this branch until end-to-end testing and explicit release approval.

## 14. Database inspection prerequisite

The repository currently contains only two SQL migration files, for `candidate_skill_assessments` and `employer_needs`. It does not contain the migration that originally created `interview_sessions`. Therefore the next database step is a read-only schema inspection of the existing Supabase project, including columns, RLS enabled/forced status, policies, and grants for interview, candidate, employer, profile, privacy, assessment, consent, and match-related tables.

A read-only query has been added at `docs/sql/inspect-existing-schema-read-only.sql`. It returns metadata only and does not modify data or schema. No new migration should be authored against assumed columns or policies until its output has been reviewed.

## 15. Conversation integrity requirement

The current browser sends the full conversation history on every interview/employer turn. The Worker verifies the signed-in user and checks ownership when updating a supplied session ID, but it still uses the client-provided history as the prompt context. This means an authenticated client can alter or omit earlier turns before submitting the next request.

For the target API, the client should send only:
- the session/need ID (omitted only when creating a new session);
- the new user message;
- locale and a client-generated idempotency key.

The server must load the persisted conversation using both the record ID and authenticated user ID, validate the current state, append the new user turn, call the model, validate the response, and persist both turns plus the state transition atomically where possible. The client may render a local optimistic message, but it must not be the authority for interview history, evidence, assessment state, or employer brief.

Apply the same pattern to employer discovery. Prevent replay/double-submit with idempotency keys and a unique constraint or request ledger. A retry after a network timeout must return the existing result rather than append a duplicate user or assistant turn.

## 16. Verified live Supabase schema audit (2026-12-19)

The owner ran the read-only inspection query against the current Supabase project. The result confirms these existing public tables and columns:

- `candidate_profiles`: `user_id` (UUID, not null), `display_name`, `current_status`, `current_job_title`, `target_roles` (text array), `created_at`, `updated_at`. RLS is enabled, not forced. Policy: authenticated users manage their own row using `auth.uid() = user_id`.
- `candidate_skill_assessments`: UUID `id`, `user_id`, `session_id`, `skill_key`, `skill_name`, four nullable smallint dimensions (`theory_level`, `reasoning_level`, `practical_level`, `responsibility_level`), JSONB `evidence`, numeric `confidence`, `assessment_status`, `updated_at`. RLS is enabled, not forced. Policies currently allow authenticated users to INSERT, SELECT, and UPDATE their own rows.
- `candidate_skills`: UUID `id`, `user_id`, `skill_name`, text fields for theory/analysis/practical solution/execution/experience/decision levels, numeric `confidence`, `assessment_status`, `evidence_summary`, `created_at`. RLS is enabled, not forced. Authenticated users have an ALL policy for their own rows.
- `employer_needs`: UUID `id`, `user_id`, `company_name`, JSONB `conversation_history`, JSONB `hiring_brief`, `status`, `created_at`, `updated_at`. RLS is enabled, not forced. INSERT/SELECT/UPDATE policies are declared for the `public` role, with ownership expressions on the relevant operations.
- `interview_sessions`: UUID `id`, `user_id`, `status`, `started_at`, `completed_at`, JSONB `assessment_summary`, JSONB `conversation_history`. RLS is enabled, not forced. Authenticated users have an ALL policy for their own rows.

### Important interpretation of grants versus policies

RLS policies and SQL table privileges are separate controls. The audit output shows:
- `authenticated` has INSERT, SELECT, and UPDATE table grants on `candidate_skill_assessments`, matching its current own-row policies. This confirms candidates can directly write and alter their own assessment rows through the database API; this must be removed before trusted matching.
- `authenticated` has INSERT, SELECT, and UPDATE grants on `interview_sessions`, with an own-row ALL policy. The Worker should become authoritative for conversation writes; direct client writes should be removed or tightly restricted after the UI has migrated.
- `service_role` has SELECT on `interview_sessions` and `employer_needs` in the inspected grant list.
- The `employer_needs` policies are assigned to `public`, not just `authenticated`. The inspected grants list does not show authenticated/anon CRUD table grants for this table, so the policy alone does not prove anonymous access is currently possible. Still, change the policy role to `authenticated` in a controlled migration and explicitly define the intended grants.
- `candidate_profiles` and `candidate_skills` have own-row RLS policies, but the displayed grants list does not show ordinary SELECT/INSERT/UPDATE privileges for `anon` or `authenticated`. Do not infer that the policies alone make these tables accessible; inspect the application path and define intended grants explicitly.
- RLS is enabled but not forced on all five tables. This is not by itself a vulnerability for service-role access (which bypasses RLS by design), but server code must perform explicit ownership checks and never expose service-role reads across users.

### What this audit did not inspect

The current query does not return primary keys, foreign keys, unique/check constraints, indexes, triggers, sequence privileges, schema-level grants, or policies/grants outside the named table pattern. It also did not return any `profiles`, privacy, consent, invitation, or matching table in the result. Absence from this filtered result means no matching table was returned; confirm whether an auth metadata/profile mechanism is intentionally used before designing migrations.

### Required next database design decisions

1. Keep candidate read access to their own assessment rows, but remove direct candidate INSERT/UPDATE and route assessment writes through authenticated Worker code using service-role credentials plus strict user/session ownership checks.
2. Move interview and employer conversation writes behind the Worker. The server loads persisted history by both record ID and authenticated owner, appends only the new turn, and uses idempotency to prevent duplicate turns.
3. Change employer policy roles from `public` to `authenticated`, and explicitly grant only the operations actually needed by the chosen server/client architecture.
4. Define explicit foreign keys and uniqueness for `candidate_skill_assessments.session_id` to `interview_sessions.id` (and user ownership consistency), plus indexes for owner/session lookups, only after a second read-only constraint/index audit.
5. Do not create a second profile or privacy table blindly. First determine whether the current profile is stored in Auth metadata, `candidate_profiles`, or both, then choose a single canonical source and migrate safely.
6. Build additive, reversible migrations with preflight checks and post-migration verification. No migration has been applied as part of this audit.

## 17. Verified constraints, indexes, triggers, and schema grants (2026-12-19)

A second read-only audit completed successfully after replacing an unsupported `information_schema.schema_privileges` reference with PostgreSQL catalog ACL inspection. The output confirms:

### Primary keys, foreign keys, and uniqueness
- `candidate_profiles`: primary key on `user_id`; foreign key to `auth.users(id)` with `ON DELETE CASCADE`.
- `candidate_skill_assessments`: primary key on `id`; foreign key `session_id -> interview_sessions(id)` and `user_id -> auth.users(id)`, both cascading on delete; unique constraint on `(session_id, skill_key)`.
- `candidate_skills`: primary key on `id`; foreign key `user_id -> auth.users(id)` with cascade; unique constraint on `(user_id, skill_name)`.
- `employer_needs`: primary key on `id`; foreign key `user_id -> auth.users(id)` with cascade.
- `interview_sessions`: primary key on `id`; foreign key `user_id -> auth.users(id)` with cascade.

### Check constraints
- `candidate_skill_assessments` constrains `theory_level`, `reasoning_level`, `practical_level`, and `responsibility_level` to 0–4 when non-null; `confidence` to 0–1 when non-null; and `assessment_status` to `early_evidence`, `needs_clarification`, or `strong_evidence`.
- `employer_needs.status` is constrained to `draft`, `ready`, or `archived`.
- All listed constraints were validated at audit time.

### Indexes
- `candidate_profiles`: unique primary-key index on `user_id`.
- `candidate_skill_assessments`: primary-key index on `id`, unique index on `(session_id, skill_key)`, and a separate index on `user_id`.
- `candidate_skills`: primary-key index on `id`, unique index on `(user_id, skill_name)`.
- `employer_needs`: primary-key index on `id` and index on `(user_id, updated_at DESC)`.
- `interview_sessions`: primary-key index on `id` only. No separate `user_id` index appeared in the inspected index list.
- No custom (non-internal) triggers were returned for these five tables.

### Schema ACL
The `public` schema grants `USAGE` to `anon`, `authenticated`, and `service_role`; no schema-level `CREATE` privilege was reported for these roles.

### Design implications
1. The current foreign keys prove that each assessment references a real session and a real auth user independently, but they do **not** prove that `candidate_skill_assessments.user_id` equals the `interview_sessions.user_id` for that session. The Worker must verify this association on every write; a future migration may add a composite unique key and composite foreign key after checking for duplicate or inconsistent historical rows.
2. Add an index on `interview_sessions(user_id, started_at DESC)` or at minimum `(user_id)` only if query patterns and query plans justify it; do not add redundant indexes automatically.
3. Existing unique key `(session_id, skill_key)` supports safe upsert per skill/session. Preserve it.
4. Existing 0–4, 0–1, and status checks should be preserved; application enums and validation must match these exact allowed values.
5. Existing `employer_needs` status vocabulary is `draft/ready/archived`; do not introduce new values without an intentional constraint migration and consumer update.
6. No custom triggers means timestamp maintenance and audit behavior must be implemented explicitly in server code or added deliberately with tested migrations; do not assume `updated_at` auto-updates.
7. Keep all current primary keys and foreign keys. New tables and constraints should be additive; no destructive rebuild is justified by this audit.
8. The ACL output is limited to the public schema ACL and the named roles; it does not audit default privileges, function execution grants, sequences, storage buckets, or auth schema internals.


## 18. Audit completion and superseding notes (2026-12-19)

The constraints/indexes/triggers/schema-ACL audit described in section 17 is now complete. It supersedes the earlier statements in sections 14 and 16 that those metadata categories were still unknown. The verified findings and their limitations are recorded in section 17.

Before authoring migrations, the remaining implementation review is to trace the exact current client and Worker read/write paths for:
- `candidate_profiles` versus Supabase Auth `user_metadata` and browser-local profile fields, to select one canonical profile source without losing user data;
- all direct browser writes to `interview_sessions`, `candidate_skill_assessments`, and `employer_needs`, so grants/policies are tightened only after the client has moved to the server API;
- all Worker service-role usage and ownership checks, including verifying that an assessment's `user_id` matches the owner of its `session_id`;
- existing rows that could violate a future composite ownership constraint before any such constraint is proposed.

No migration is ready to run solely from the metadata audit. The next deliverable is a migration design with preflight checks, backward-compatible transition steps, rollback notes, and post-migration tests. Any destructive or access-tightening step must be sequenced after the corresponding application path is ready, so the current test UI is not accidentally broken. Production remains untouched.


## 19. Verified application read/write path audit (2026-12-19)

The active branch's public/index.html, worker.js, and duplicate functions/api handlers were inspected. This section records code paths present in the inspected files; it does not claim a migration or runtime test has been performed.

### Candidate profile and preferences

- The active browser UI loads profile fields by merging localStorage[PROFILE_KEY] with currentUser.user_metadata.jtd_profile; Auth metadata values take precedence when the same key exists.
- Saving a profile writes the profile object to local storage and calls supabaseClient.auth.updateUser({ data: { jtd_profile: data } }). The inspected UI does not write profile fields to public.candidate_profiles.
- Profile photo data is compressed in the browser and stored only in local storage under the avatar key. It is not uploaded to Supabase Storage by this path.
- Language, private-by-default, and notification preferences are stored only in local storage. The showName, showAge, and showLocation checkboxes are profile fields in the same local/Auth-metadata profile object; they are not a consent-event workflow and do not currently govern an employer-facing identity release flow.
- The profile includes personal fields such as birth date, city/country, work rights, salary expectations, and marital status. The canonical profile design must classify fields, minimize what is stored in Auth metadata, and prevent private fields from entering employer-facing search/matching responses by default.
- candidate_profiles and candidate_skills were not referenced in the inspected active public/index.html or worker.js paths. This is a bounded code finding, not proof that no other branch, older UI, or external client uses them.

### Candidate interview and assessment

- On startup, the browser directly reads the latest in_progress row from interview_sessions for the signed-in user and loads its conversation_history.
- The browser also directly reads candidate_skill_assessments for the current session. The assessment page performs another direct read filtered by both session_id and user_id.
- For each interview turn, the browser posts name, the complete client-held history, first, and sessionId to /api/interview.
- The Worker verifies the Supabase access token and obtains the authenticated user identity. It filters and bounds the supplied history, but it does not load the existing session history from Supabase before constructing model context.
- The Worker inserts a new interview_sessions row with user_id for a new session. For an existing session it updates by both id and user_id, which is an ownership filter. However, the update replaces conversation_history with client-supplied history plus the new assistant response; it does not append one server-validated new user turn to server-loaded history.
- The Worker extracts assessment JSON and upserts candidate_skill_assessments using the caller's user access token (anon API key plus the user's bearer token), not a service-role key. Row user_id and session_id are set by Worker code, but current database policies still allow the candidate to insert/update their own assessment rows directly. The assessment is therefore not yet protected as an authoritative record.
- The Worker checks that an existing session update returns a row for the authenticated user. Before a future composite ownership constraint, it must also verify that the session belongs to the authenticated user and that assessment user_id exactly matches the session owner. The independent foreign keys do not enforce this relationship.
- The interview handler GET path returns the configured Supabase URL and anon key. These are public client configuration values, not service-role secrets; retain public-key/RLS assumptions and never expose privileged keys through this endpoint.

### Employer need discovery

- The browser directly reads the latest employer_needs row for the authenticated user, including conversation_history and hiring_brief.
- For each employer turn, the browser posts complete employerHistory, company name, and sessionId to /api/employer.
- The Worker authenticates the caller and filters/bounds supplied history, but does not load the existing employer_needs conversation from the database before using client-supplied history as model context.
- New employer records are inserted with authenticated user.id; existing records are updated with both record ID and user_id filters. This is a useful ownership check, but it does not make client-supplied history authoritative.
- The browser's direct employer read means client SELECT access must remain available until the UI has moved to a Worker read endpoint. Do not revoke grants or policies before that migration.

### Duplicate/legacy handler paths and runtime boundary

- worker.js contains the active /api/interview and /api/employer handlers for the Cloudflare Worker runtime.
- Similar handlers also exist in functions/api/interview.js and functions/api/employer.js. They duplicate the same broad trust model: the client supplies conversation history, and the handler stores it. The deployed Netlify configuration and Cloudflare Worker route need a separate runtime decision before removing or changing either implementation.
- The active Android/Worker UI uses the Worker API origin configured in public/index.html. This code review does not establish that the older root index.html or Netlify Functions path is currently a supported, working production route.

### Required target changes before database tightening

1. Introduce server-authoritative conversation turns: browser sends only sessionId (nullable for creation), the new user message, locale, and an idempotency key. Worker authenticates, loads the record by ID and owner, validates state, appends the new turn to server-loaded history, and saves the result atomically or with a concurrency-safe strategy. For a new session, create the record server-side.
2. Apply the same server-authoritative history model to employer conversations. Worker must load employer_needs by both ID and authenticated owner before using saved history.
3. Move candidate assessment reads and writes behind the Worker. The candidate-facing assessment endpoint may return only the authenticated candidate's own assessment; assessment writes must use server credentials only after verifying session ownership and evidence validation. The service-role secret must remain server-side.
4. Move profile persistence to one explicit canonical design. Decide which fields belong in a dedicated profile table and which minimal claims, if any, belong in Auth metadata. Migrate local-only values and existing jtd_profile metadata without silently overwriting either source. Keep avatar handling separate until a private storage and access model is designed.
5. Replace local-only privacy preferences with persisted, versioned privacy settings and auditable consent events before employer discovery or invitation flow. A checkbox alone is not proof of informed consent or identity-release authorization.
6. Only after corresponding UI reads have moved to server endpoints should database SELECT/INSERT/UPDATE grants and RLS policies be tightened. Preserve a read-own path for candidates where intended, but do not permit candidate writes to authoritative assessment records.
7. Audit existing assessment rows for session/user mismatches and duplicate or malformed evidence before proposing a composite foreign key. Run preflight queries first; do not add the constraint until data is clean and the Worker enforces the same invariant.
8. Add tests for cross-user session IDs, mismatched assessment user/session pairs, forged client history, replayed idempotency keys, concurrent turns, unauthorized profile fields, and employer record ownership.

### Current migration readiness

The application-path review is complete for the inspected active UI and Worker files. It confirms database access tightening must be delayed until client read paths are migrated. No SQL has been run, no policies or grants have been changed, no service-role write path has been implemented, and no production service has been modified. The next deliverable is the coordinated implementation and migration plan, including explicit transition order, preflight SQL, rollback strategy, and acceptance tests.


## 20. Coordinated implementation and database migration plan (design only, 2026-12-19)

This is the proposed sequence for the isolated test branch and test Worker. It is not an authorization to run SQL, deploy, change Supabase policies, or touch production.

### Phase A — establish a safe baseline

1. Keep the current production Worker, Netlify site, and Supabase policies unchanged.
2. Record the current test branch commit, test Worker version, schema/policy/grant snapshot, and row counts. Export a recoverable database backup before any write migration.
3. Run docs/sql/next-read-only-preflight.sql and retain its results. In particular, assessment/session owner mismatches must be zero before a composite ownership constraint is considered.
4. Decide and document the canonical runtime for the test app. The current active Android UI uses the Cloudflare Worker; the root Netlify UI and duplicate Netlify function handlers must not be treated as equivalent until tested.

### Phase B — make conversation state server-authoritative

1. Change the browser interview request contract to send only the new user message, nullable session ID, locale, and a client-generated idempotency key. Do not accept a client-supplied transcript as authoritative. Candidate display name should be read from the permitted profile field or treated as untrusted display context only.
2. For an existing interview session, Worker must query by both session ID and authenticated user ID, load the persisted history, validate the session status, and append the new user turn on the server. It then calls the model and persists the assistant turn.
3. Apply the same contract to employer conversations: load the employer record by ID and authenticated owner, then append only the new turn to server-loaded history.
4. Implement concurrency and replay protection before enabling the new contract. Preferred design is a database transaction/RPC that locks the session row, checks a unique request key scoped to user/session, and commits the appended turn plus the response/result exactly once. A simple read-then-PATCH sequence without locking is not sufficient for simultaneous requests.
5. During transition, use an explicit API version or feature flag. Do not silently mix old clients that send full histories with the new server-authoritative contract. Remove the legacy contract only after test clients have migrated.
6. Add server read endpoints for restoring candidate and employer sessions, filtered by authenticated owner. The browser should no longer query interview_sessions or employer_needs directly once these endpoints pass tests.

### Phase C — make assessment records authoritative

1. Keep candidate read-own access temporarily while the assessment UI is migrated to a Worker read endpoint.
2. Validate model output server-side: allowed skill key format, levels 0–4 or null, confidence 0–1, exact allowed status vocabulary, bounded evidence array, and quotes that are actually present in candidate messages from the server-loaded transcript.
3. Before writing, load the interview session by ID and authenticated owner; derive assessment user_id from that verified session, never from request JSON.
4. Use the service-role credential only inside the Worker for assessment writes. Never send it to the browser, logs, or API responses. Keep the credential isolated to the test Worker until the test path is validated.
5. Move assessment reads from direct Supabase browser calls to an authenticated Worker endpoint. Then remove candidate INSERT/UPDATE privileges and policies for candidate_skill_assessments, preserving only the intended candidate read-own route (or use Worker-only reads if that is the chosen final model).
6. Verify that candidate_skill_assessments.user_id equals interview_sessions.user_id for every existing and newly written row. Only after preflight is clean should a composite unique key on interview_sessions(id,user_id) and composite foreign key on candidate_skill_assessments(session_id,user_id) be proposed. Validate lock/availability and migration duration on the test database first.

### Phase D — establish one canonical candidate profile and privacy model

1. Use public.candidate_profiles as the proposed canonical profile record, subject to a final field-by-field privacy review. Keep Auth metadata limited to authentication/provider claims and, only if essential, non-sensitive display metadata.
2. Add an authenticated Worker profile read/write API. The Worker derives user_id from the verified token and validates an allowlist of profile fields; never accept user_id from the browser.
3. Migrate existing jtd_profile metadata and local profile values through an explicit merge preview. Do not silently let either source overwrite the other. Resolve conflicts field-by-field and make the migration idempotent.
4. Keep avatar data out of Auth metadata and ordinary profile JSON. Design private object storage, size/type validation, access controls, and deletion behavior separately before enabling photo upload.
5. Persist privacy settings separately from general profile fields. Record versioned consent events for each purpose (profile visibility, search/discovery, identity disclosure, contact sharing). Default to private; a change of preference must not retroactively imply consent to disclose identity or contact details.

### Phase E — tighten database access only after application cutover

1. Confirm there are no remaining active browser reads/writes to tables whose grants or policies will change.
2. Apply explicit grants and RLS policies in small, ordered migrations. First remove candidate INSERT/UPDATE on assessment rows after server writes and Worker reads are live. Then address direct session and employer table access after their Worker endpoints are live.
3. Change employer_needs policies from public to authenticated only after confirming the chosen Worker/client access model and grants.
4. Add indexes only from measured query patterns and EXPLAIN plans. Do not add a speculative interview_sessions index solely because it is absent from the current audit.
5. Add the composite assessment/session ownership constraint only after the read-only preflight reports zero mismatches and the Worker enforces the same invariant.

### Rollback and release gates

- Every schema change must be additive where possible and isolated in a separate migration. Do not drop legacy columns or metadata during the first rollout.
- Keep the previous UI/API contract available behind a temporary versioned route during test migration, but do not allow it to write trusted assessment data.
- If a new Worker endpoint fails, route the test UI back to the previous test API version while retaining existing read access; do not roll back by re-enabling candidate writes to authoritative assessment rows.
- If a policy migration blocks the UI, revert the specific policy/grant migration from a prepared rollback script only after verifying the prior policy state. Never use broad grants as an emergency shortcut.
- Post-migration acceptance tests must cover: owner-only reads; cross-user session ID rejection; forged transcript rejection; exactly-once idempotency; concurrent turns; evidence quote provenance; candidate inability to alter scores; assessment/session owner consistency; profile merge conflict handling; privacy defaults; consent-gated identity release; and employer record isolation.
- Test on the isolated Worker and test database first. No PR merge, production deployment, or production database change is part of this plan.

### Current status

The application-path audit and proposed rollout sequence are documented. A read-only SQL preflight file has been added at docs/sql/next-read-only-preflight.sql. It has not been executed. No schema migration, grant, policy, data rewrite, Worker deployment, Netlify deployment, or PR merge has been performed in this step. The next technical step is implementation of the server-authoritative API contract and its automated tests on the architecture branch, followed by a separate review of the migration SQL before any database execution.


## 21. Implemented experimental capabilities and remaining release blockers (2026-12-19)

This section supersedes earlier status statements in sections 19–20 where those statements said that no service-role assessment write path or versioned candidate API had been implemented. All items below exist only on `architecture/product-system-blueprint`; they have not been deployed.

### Implemented on the experimental branch

- Candidate interview UI now calls `POST /api/v2/interview` with only the new message, session ID, idempotency key and optional self-reported AI-assistance value. Pending turns are saved locally so a retry reuses the same key; a new answer is not sent until the pending turn is retried.
- The v2 Worker loads transcript history through server-side RPCs, rejects browser-supplied history, and persists the assistant turn. Assessment writes use the Worker service role after session ownership validation; assessment reads use an owner-checked Worker endpoint.
- Candidate assessment display distinguishes past-work evidence from simulation evidence; scenario evidence cannot be displayed as proof of historical practical execution or responsibility.
- Reviewed role-blueprint validation and provisional evidence-based evaluation are implemented. The evaluator preserves missing evidence as unassessed, reports evidence coverage and critical gaps, and returns a provisional score only when supported.
- A two-sided capability-fit evaluator now requires a ready employer brief and a reviewed, enabled, unexpired role blueprint. It explicitly leaves authority, work environment, location eligibility, language, compensation and mutual preferences unassessed rather than inventing a total fit.
- Candidate discovery is opt-in and defaults to excluded. The candidate settings UI can enable/revoke capability-summary-only discovery. Employer match runs query only opted-in candidates and return pseudonymous summaries without raw interview quotations or candidate IDs.
- Employer invitation creation, candidate invitation inbox/decision, employer invitation status, and separate candidate-controlled identity sharing are implemented as Worker endpoints and UI. Accepting an invitation does not reveal identity unless the candidate separately checks the identity-sharing option. Revoking discovery consent cancels pending invitations and clears prior identity-sharing flags.
- Candidate privacy and identity-disclosure actions are written to an append-only audit table.
- Candidate discovery and invitation privacy updates now use atomic, service-role-only RPCs that also write append-only audit events. Added migrations `202612190003_private_matching_and_consent.sql`, `202612190004_employer_turn_idempotency.sql`, and `202612190005_tighten_employer_needs_access.sql`, with read-only verification scripts and an isolated-test migration runbook.

### Important limitations and blockers

1. **Legacy employer route remains for compatibility only.** The current experimental UI now uses `/api/v2/employer/turn` with server-loaded transcript history, idempotency keys and RPC persistence. The old `/api/employer` handler remains available for legacy clients and must be retired only after the test UI is verified.
2. **Session restore has moved behind Worker APIs.** The current experimental UI now uses owner-verified Worker endpoints for candidate and employer session restore. Keep existing database policies until test coverage confirms there are no other clients or older deployed surfaces relying on direct reads.
3. **No reviewed role blueprint has been seeded.** Matching correctly returns `ROLE_BLUEPRINT_UNAVAILABLE` until a domain reviewer creates and approves a blueprint for the exact role family and work country. Do not bypass this gate or approve an unreviewed AI-generated blueprint.
4. **Matching is capability-only at this stage.** It does not yet verify mutual preferences, decision authority, work environment, language proficiency, compensation fit, work rights, relocation or sponsorship. It must not be presented as a complete hiring recommendation.
5. **No direct invitation communication channel exists.** The current invitation flow records decisions and consent; notifications, secure two-way messaging, expiry/withdrawal policy and contact workflow still need completion.
6. **No simulation scenario is active.** The scenario contract and validator exist, but no curated scenarios are seeded, delivered or scored.
7. **No database migration has been executed.** Migrations `202612190001_interview_turn_idempotency.sql` through `202612190005_tighten_employer_needs_access.sql` remain pending. The read-only preflight and backup must precede execution.
8. **No deployment or full end-to-end validation has occurred.** Worker and UI source syntax checks and deterministic helper smoke checks have passed in this session. GitHub Actions run `50457633743` completed successfully: architecture validator passed, Worker contract tests passed, Android assets bundled, and debug APK built/uploaded (artifact `Job-Talent-Discovery-APK`, about 3.99 MB). The APK has not been installed on a real device. No test Worker deployment, Netlify deployment, production change or PR merge has occurred.

### Required order before a usable end-to-end test

1. Validate employer turn persistence and both session-restore APIs with the contract suite and the isolated test database.
2. Finish role-blueprint administration/review and seed at least one genuinely reviewed blueprint; keep it disabled until human review is complete.
3. Complete the read-only preflight, inspect all five pending migrations, back up the test database, then apply them to the isolated test Supabase project in order.
4. Run post-migration verification and all Worker contract tests; resolve every failure before deploying the test Worker.
5. Deploy only the isolated test Worker and test UI; exercise candidate opt-in, employer matching, anonymous invitation, candidate accept/decline, identity-sharing opt-in/revocation, and cross-account access with two separate test accounts.
6. Complete Android installation testing and employer/candidate end-to-end checks before any PR merge or production rollout.

The matching and consent foundation is implemented, but the product is not yet a complete or deployable hiring system. This status is intentionally explicit so the prototype is not mistaken for a validated recruitment product.


### Follow-up implementation update

The employer conversation UI has now been switched to the server-authoritative `/api/v2/employer/turn` contract. Migration `202612190004_employer_turn_idempotency.sql` creates the employer turn ledger and begin/complete RPCs. Migration `202612190005_tighten_employer_needs_access.sql` restricts employer brief access to authenticated owner policies. Migration 003's consent and identity-release RPCs perform the audit and invitation cleanup atomically. The browser sends only the new message, need ID, idempotency key and optional self-reported AI-assistance value; retry reuses the same key. Candidate and employer session restoration now use owner-verified Worker GET endpoints instead of direct browser table reads. The legacy employer route remains only for compatibility and has not been removed.
