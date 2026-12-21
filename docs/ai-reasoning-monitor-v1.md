# AI Reasoning Monitor v1.1 — Test Environment Only

## What this monitor proves

The monitor records observable execution checkpoints and bounded, user-safe metadata. It does not expose private model reasoning, raw candidate answers, prompts, provider bodies, or secrets. A passed pipeline checkpoint means that stage ran successfully; it does not prove that the model's conclusion is correct.

The monitor is diagnostic only and must never change candidate scores or hiring decisions.

## Current implementation

- Per-turn traces are returned by the test Worker.
- The Owner Console stores up to 50 traces locally and supports JSON export/copy.
- Checkpoint metadata is allowlisted and bounded.
- Research telemetry has a defined, validated vocabulary for role/country resolution, retrieval, source quality, problem extraction/ranking, question grounding, and knowledge validation.
- Source URLs are HTTPS-only and have query strings/fragments removed before storage.
- Unknown research checkpoint names fail visibly rather than being silently accepted.
- The primary Supabase project and production Worker remain out of scope; no database migration is required for this telemetry.

## Important current limitation

**Actual job research is not yet connected to this Worker.** The current monitor explicitly records `research_skipped` with reason code `research_not_integrated`. It must not report sources, extracted problems, or validation as successful until a real retrieval and validation adapter is implemented and its results are passed into the monitor.

This increment makes the monitor capable of safely recording research. It does not pretend that internet research has already been implemented.

## Research checkpoint contract

The monitor accepts only these research stages:

1. `job_profile_resolved`
2. `job_research_started`
3. `job_research_completed`
4. `sources_retrieved`
5. `source_quality_assessed`
6. `problem_candidates_extracted`
7. `problem_frequency_estimated`
8. `problem_ranked`
9. `question_grounded_in_problem`
10. `knowledge_validation_completed`
11. `research_skipped`

Safe metadata may include a bounded role label, work country, retrieval engine identifier, query category (not the raw search query), source count, source domains/titles, sanitized HTTPS source URLs, source-quality classes, problem IDs/count, frequency evidence basis, ranking/validation status, cache-hit status, and a short skip reason.

Do not store raw search queries, raw pages, prompts, answers, API keys, authorization headers, provider bodies, or chain-of-thought. A source URL's query string and fragment are removed because they can contain tracking or private tokens.

## Existing execution checkpoints

A candidate turn can report request/authentication/session/context, orchestrator analysis, assessment validation, consistency, decision gate, memory validation, reply selection/schema validation, persistence, skill-evidence extraction/validation/persistence, and response readiness. Failed stages must be marked failed or skipped with a reason; the monitor must not infer that an unvisited stage passed.

## Decision summary

Allowed summary fields include answer status, answer-quality score, confidence, chosen action, concern category, short user-safe reason, consistency/evidence/memory status, and bounded job-research status/count/validation fields. No answer text or evidence quote is included.

## Owner report

Open Account → Owner console → AI Reasoning Monitor. The panel shows recent local traces. Use **Export JSON report** or **Copy JSON report** to share a report in this chat. Reports remain on the same device/browser profile until cleared or local app data is removed; this is not a server-side telemetry archive.

## Validation still required

Automated tests cover metadata allowlisting, private-content exclusion, source URL sanitization, bounded traces, research checkpoint validation, golden-case comparison, and the distinction between `not_assessed` and score zero.

Live end-to-end testing is still required to confirm that the actual Worker emits the explicit `research_skipped` event, that the Owner Console displays its reason and metadata, and that later research adapters report only stages they truly completed. Live golden interview scenarios and real-device testing remain separate release gates.

## Rollout and safety

- Keep changes on `feature/ai-orchestration-v1` and deploy only the test Worker.
- Do not merge PR #9 or deploy production.
- Do not modify the primary Supabase project.
- A fresh APK is needed only if the Owner Console UI changes are to be tested on Android; it is not required for Worker-only telemetry changes.
