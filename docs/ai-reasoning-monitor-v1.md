# AI Reasoning Monitor v1 — Test Environment Only

## Purpose
Measure whether the interview orchestrator completed the required decision process for each candidate turn. This monitor records observable checkpoints and outputs; it does not request, store, or expose hidden chain-of-thought.

## Scope and safety
- Test environment only. Do not enable on production/main Worker.
- Do not store provider prompts, API keys, authorization headers, raw provider responses, or hidden reasoning.
- Store only bounded, user-safe summaries, checkpoint statuses, timings, validation outcomes, and IDs.
- The monitor is diagnostic, not a candidate score and must never influence hiring decisions.
- Monitoring failure must not block a valid interview turn; report telemetry failure separately.

## Per-turn checkpoints
Each turn should produce a trace with:
1. `request_received`: request accepted and candidate/session/turn identifiers validated.
2. `context_loaded`: prior conversation and structured interview memory loaded.
3. `question_identified`: exact previous assistant question captured (or opening context).
4. `answer_review_requested`: review call started; elapsed time recorded.
5. `answer_review_received`: provider returned a response; record HTTP status, provider/model identifiers (non-secret), response latency, and safe error category. Never log response body wholesale.
6. `assessment_validated`: JSON parsed; required fields, score dimensions, evidence quote, and decision schema validated.
7. `context_consistency_checked`: prior claims/questions compared; record whether a contradiction or unresolved gap was detected, not private reasoning.
8. `decision_gate_passed`: chosen action is valid for assessment status and required fields.
9. `memory_update_validated`: structured memory update passed exact-quote and source-type checks.
10. `reply_validated`: one question only, correct language, not duplicated, and reply includes the selected question.
11. `state_persisted`: interview state and turn result persisted successfully.
12. `response_sent`: client response returned.

Each checkpoint: `name`, `status` (passed/failed/skipped), `duration_ms` where measurable, and a short safe `detail`. Failure records include stable error codes such as `PROVIDER_HTTP_400`, `INVALID_JSON`, `DECISION_SCHEMA_INVALID`, `MEMORY_QUOTE_INVALID`, `DUPLICATE_QUESTION`, `PERSISTENCE_FAILED`.

## Decision summary
Record:
- question intent: context_experience / responsibility_scope / practical_execution / technical_reasoning / outcome / clarification / other
- action: clarify / continue / context_question / specialist_question / not_assessable
- status: assessed / needs_clarification / not_assessed
- answer-quality score and confidence
- applicable score dimensions only
- evidence status: not_tested / self_reported / partial / demonstrated
- detected concern category and whether it was resolved
- short user-safe reason summary
- next focus category (not hidden reasoning)

## Report
The test UI should expose a collapsible **AI Monitor** panel per interview turn, plus a session summary:
- checkpoint timeline with pass/fail/skipped and durations
- decision/action and score type
- what the model noticed (short explanation / concern label)
- what it did next and why (safe summary)
- unresolved gaps and contradictions
- provider/model and request status
- total latency and any retry/failure

A downloadable JSON diagnostic report should be available from the test owner console. Candidate-facing chat should not display internal diagnostics by default.

## Test cases / acceptance criteria
- Normal context answer: all applicable checkpoints pass; no practical evidence demanded; evidence status remains self_reported/not_tested.
- Practical example: asks for method, tools, role, frequency, and outcome when needed; no premature claim of demonstrated skill.
- Technical error: flags the specific issue and asks one respectful clarification; does not accept the incorrect claim as fact.
- Contradiction: links both exact candidate quotes, asks for clarification, and preserves unresolved status until resolved.
- Already-answered question: duplicate-question check fails the proposed reply and requests a new question.
- Provider 4xx/5xx or malformed JSON: records safe failure code and elapsed time, does not silently advance, and allows idempotent retry.
- Missing telemetry write: interview still returns its valid result; monitor reports telemetry unavailable.
- Privacy: automated test asserts that secrets, raw provider bodies, and hidden chain-of-thought are never present in a trace.

## Rollout
1. Add test-only telemetry schema and RLS.
2. Instrument the orchestrator at the checkpoints above.
3. Return a compact trace to the test client and persist a bounded session event.
4. Add owner-only monitor UI and JSON export.
5. Run deterministic unit tests and live multilingual scenarios.
6. Keep PR #9 draft/unmerged and do not touch the primary Supabase project until all gates pass.
