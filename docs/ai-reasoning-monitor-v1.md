# AI Reasoning Monitor v1 — Test Environment Only

## Current implementation status

Implemented on `feature/ai-orchestration-v1`:
- Worker emits a bounded per-turn trace with execution checkpoints, safe status codes, elapsed time, and a user-safe decision summary.
- Test Owner Console stores up to 50 traces in local device storage, displays the latest traces, and offers JSON export and copy.
- Unit tests cover trace privacy filtering, bounded output, outcome/status normalization, and golden-case comparison.
- No Supabase migration or production setting was changed. The trace is returned to the authenticated test client and stored locally; it is not a server-side telemetry archive.
- PR #9 remains draft/unmerged. The primary Supabase project and production Worker are out of scope.

Not yet complete:
- A fresh Android APK containing this UI has not yet been built and installed.
- Golden-case evaluator is an offline comparison helper; it does not yet call a live model or automatically replay every scenario.
- The report is local to the device/browser profile. To share it with the assistant, export or copy the JSON and attach/paste it in this conversation.
- Full model-output correctness still requires running the multilingual golden scenarios and reviewing the actual results.

## Purpose and safety
Measure whether the interview orchestrator completed the required decision process for each candidate turn. The monitor records observable execution, not hidden chain-of-thought.
- Test environment only; do not enable on production/main Worker.
- Never store provider prompts, API keys, authorization headers, raw provider bodies, raw candidate answers, or private reasoning.
- Only bounded checkpoint metadata and short user-safe decision summaries are allowed.
- The monitor is diagnostic only; it must never change candidate scores or hiring decisions.
- Local report storage is best-effort and must not block a valid interview turn.

## Execution checkpoints
A candidate turn can report:
1. `request_received`
2. `authentication`
3. `session_context_loaded`
4. `conversation_context_prepared`
5. `question_context_identified`
6. `idempotency_check` / `idempotent_recovery` when applicable
7. `orchestrator_analysis` with provider HTTP status and a safe failure category
8. `assessment_dimensions_validated` with applicable dimensions, not the answer text
9. `consistency_check` (passed or skipped when not applicable)
10. `decision_gate` with selected action/status
11. `memory_update_validation` with validation status
12. `reply_selection` / `initial_reply_provider`
13. `reply_schema_validated`
14. `session_persistence`
15. `answer_assessment_persistence`
16. `skill_evidence_extraction_started`, `skill_evidence_provider`, `skill_evidence_validation`, and `skill_evidence_persistence`
17. `response_ready`


A failed turn may stop earlier and should include the failure checkpoint. The monitor does not claim that a stage passed if it was not reached. Duration is elapsed time from request start to each checkpoint.

## Decision summary
The report may include answer status, answer-quality score, confidence, chosen action, concern category, a short user-safe reason, whether consistency was applicable/checked, whether an exact evidence quote was validated, and memory validation status. No candidate answer or evidence quote is included.

## Owner report
Open Account → Owner console → AI Reasoning Monitor. The panel shows recent local traces. Use **Export JSON report** or **Copy JSON report** to share a report in this chat. The report stays on the same device until cleared or local app data is removed.

## Validation
Automated unit tests cover:
- privacy allowlist (raw answers, prompts, authorization headers, and chain-of-thought are excluded)
- maximum checkpoint count and bounded summaries
- expected decision/status/score comparison for golden cases
- `not_assessed` remains distinct from score zero
- expected checkpoint presence and trace outcome

Live golden scenarios still need to be run against the test Worker. Required cases include: context-only introduction, short sufficient answer, ambiguous technical claim, contradiction, greeting, duplicate retry, provider HTTP 400, invalid structured response, and database write failure.

## Rollout
1. Keep all changes on `feature/ai-orchestration-v1` and deploy only the test Worker.
2. Wait for architecture validation and monitor unit tests to pass.
3. Build a fresh Android test APK from this branch.
4. Verify the panel appears, traces are captured on both successful and failed turns, JSON can be exported/copied, and telemetry failure does not interrupt the interview.
5. Run live golden scenarios and review reports before considering any production rollout.
