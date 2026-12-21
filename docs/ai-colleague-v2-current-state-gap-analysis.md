# AI Colleague v2 — Current-state gap analysis

**Status:** Repository audit note; based on read-only inspection.
**Audited repository:** `Yasir766-space/job-talent-discovery`
**Audited implementation branch:** `feature/ai-orchestration-v1`
**New design branch:** `architecture/ai-colleague-learning-v2`
**Date:** 22 December 2026
**No runtime, database, secret, or deployment changes were made for this audit.**

## 1. Existing work worth preserving

The current orchestration branch already contains useful foundations:
- provider configuration is moved behind a server-side adapter/gateway;
- candidate turns use a central orchestrator that returns assessment, state update, decision, and conversational reply together;
- explicit decision actions include `clarify`, `continue`, `context_question`, `specialist_question`, `not_assessable`, and `redirect`;
- a structured interview state records phase, context, skills, evidence, confirmed facts, unverified claims, contradictions, open questions, and asked questions;
- exact-quote evidence validation is implemented;
- candidate professional-topic correction can redirect the interview;
- conversation style options include formal, friendly, casual, humorous, and direct;
- monitoring includes safe research checkpoint vocabulary and explicitly records that job research is not integrated in this Worker revision;
- tests exist for interview state, answer scoring, and monitoring.

These foundations should be reviewed and extended rather than discarded.

## 2. Confirmed gaps against AI Colleague v2

### A. Candidate agency and conversation control
- No explicit `skip_question` decision or first-class skip intent was found in the audited Worker contract.
- The current decision contract does not explicitly represent requests to simplify, rephrase, explain why, correct a previous answer, or pause/end.
- The prompt contains guidance for clarification and topic redirection, but candidate-controlled navigation needs explicit validated states and tests.
- A greeting/social message currently has a path that returns the candidate to the current unanswered question; the new design must distinguish this from an explicit request to skip that question.

### B. Experience evidence
- The structured state captures role context and skill evidence but does not yet define a complete lifecycle for optional experience documents or work samples.
- The new design must distinguish a candidate saying that evidence exists, offering it, uploading it, and having it actually reviewed.
- Years of experience must remain context only; capability calibration must be per skill and supported by evidence.

### C. Reusable occupational knowledge and research
- The audited Worker explicitly marks research as skipped with reason `research_not_integrated`.
- Research checkpoint names in monitoring are observability vocabulary; they do not prove that retrieval, source validation, knowledge storage, or reuse is implemented.
- No connected reusable role/specialty/country knowledge retrieval path was confirmed in this Worker revision.
- No versioned knowledge-item lifecycle, source review, expiry, or role/specialty inheritance contract was confirmed.

### D. Learning from interviews
- The current structured interview memory is candidate/session memory, not a shared occupational learning system.
- No complete capture → de-identification → deduplication → validation → review → publish → regression → rollout pipeline was confirmed.
- No governed mechanism was confirmed for learning which question formulations work for novice, experienced, or specialist candidates.
- No explicit distinction was confirmed between learning technical knowledge, learning question strategy, learning answer-elicitation strategy, and learning from system mistakes.

### E. Rare expertise
- Research monitoring has names for problem frequency and ranking, but the audited Worker explicitly says research is not integrated.
- No implemented, validated separation was confirmed between problem prevalence, solver scarcity, problem criticality, and an individual's demonstrated capability.
- Any prevalence calculation will require explicit cohort/denominator definitions and deduplication by person and semantically equivalent problem reports.

### F. Cultural and personal communication
- Conversation style is currently a small fixed set supplied in the request; no persisted country/language communication knowledge layer was confirmed.
- No evidence-based distinction was confirmed between language/locale, country-level professional conventions, and the individual's own preferred style.
- Cultural adaptation must be designed as a presentation-only layer and must not influence scoring, competence assumptions, or matching.

## 3. Repository and release risks

- `main` is not equivalent to the experimental orchestration branch. The main branch's root `worker.js` still contains a legacy Groq-specific request path and a long prompt; its `package.json` does not contain the test script present in the orchestration branch.
- The orchestration work is in draft PR #9, targeting `test/android-cloudflare-no-netlify-clean`; it is not merged.
- The latest Cloudflare PR comment for PR #9 reported a failed build and no deployment for commit `50a07ac5fcec0eba75dbe81354b32d314c547ee5`. This is not evidence of a successful live test Worker.
- PR #9 includes a test-only migration for structured interview state and its description says it was applied only to the `jtd-test` Supabase project. Do not infer that the primary Supabase project has this schema.
- The experimental branch contains a large set of changes relative to `main`; do not merge it wholesale or rebase it onto production as a shortcut.
- The new design branch is based on `feature/ai-orchestration-v1` and adds architecture documentation only.

## 4. Required next design artifacts before runtime changes

1. **Candidate intent and action contract:** define skip, rephrase, simplify, explain, correction, topic switch, pause, and end semantics, including how they affect current-question state and assessment.
2. **Candidate capability profile contract:** define per-skill level, evidence coverage, confidence, role context, and optional experience-document status without treating years as proof.
3. **Knowledge item and role-profile contract:** define inheritance across role family/specialty/country/work setting, source provenance, validation tiers, versioning, and refresh.
4. **Interview-method learning contract:** define how question intent, candidate segment, clarity, evidence yield, friction, and outcome are captured and evaluated.
5. **Shared learning governance contract:** define consent, de-identification, deduplication, review, dispute, retention, and release.
6. **Rare-expertise measurement contract:** define problem prevalence cohort, distinct solver count, criticality, evidence strength, and uncertainty independently.
7. **Cultural adaptation contract:** define locale and personal preference signals, opt-out/correction, anti-stereotyping tests, and strict separation from assessment.
8. **End-to-end evaluation matrix:** include novice and expert paths, multilingual and cultural cases, skip/change/simplify, rare skills, evidence handling, and failure/retry cases.

## 5. Safe implementation order

- Keep the current orchestration branch and PR #9 untouched while the v2 contracts are designed.
- Compare the existing decision and memory code against the new contracts.
- Implement one isolated slice at a time on a test-only branch.
- Add migrations only after schema, RLS, consent, and retention review.
- Run unit, contract, multilingual, privacy, and security tests before any test deployment.
- Do not deploy to production, merge to `main`, change primary Supabase, switch provider secrets, or distribute an APK without a separate explicit release decision.


## 6. Implementation progress on the v2 branch

After the initial read-only audit, an isolated implementation increment was added on `architecture/ai-colleague-learning-v2`:

- Candidate-turn intent detection is integrated into the Worker for explicit skip, uncertainty, simplification, rephrasing, relevance questions, social messages, pause, end, and professional-context correction.
- The interview state remains backward-compatible with schema v1 and now stores bounded intent history, question IDs, and skipped/parked question statuses.
- The Worker retrieves only approved, non-expired role knowledge, approved interview-method patterns, and approved locale communication guides through the authenticated user context.
- Candidate capability profiles are derived separately for each skill and evidence dimension.
- Shared-learning capture is off by default, requires an explicit registered-account consent, stores de-identified excerpts, and leaves observations pending review. Unverified observations are never auto-published.
- Candidate settings expose the optional consent control; withdrawing consent deletes the user's pending observations.
- Test-only database migrations create the knowledge, review, learning, rare-problem, communication-guide, and release domains. All new tables have RLS enabled and the anonymous-access linter no longer flags these new tables.
- Latest CI run [50913434108](https://github.com/Yasir766-space/job-talent-discovery/actions/runs/50913434108) passed: Worker syntax check succeeded, all 63 tests passed (63/63), and the candidate app inline-script syntax test passed.
- The mechanic knowledge seed now contains three source-backed draft records (ASE/EPA) for general diagnosis, OBD-II interpretation, and root-cause isolation. All three remain pending review and are not exposed to runtime retrieval. Broader role/country coverage and qualified approval are still required.
- No Worker deployment, APK build, merge, production migration, or primary Supabase change has occurred.

This implementation status supersedes the earlier statement that the v2 branch contained design documents only. The runtime code on this branch is still experimental and must not be promoted until the corrected CI suite and end-to-end tests pass.

- The state machine now keeps a stable active-question ID across simplification, rephrasing, "why" explanations, greetings, pauses, and corrections. The Worker assesses the candidate against that active technical question rather than the most recent meta/social assistant message; legacy pending clarification questions are recovered during normalization.
