# Competency lifecycle v1

## Purpose

This module adds deterministic lifecycle control to the existing structured interview orchestrator. It does not replace the answer evaluator, candidate-intent handler, interview memory, or conversational model.

## Core separation

- The model proposes the competency evidence, whether the current competency is sufficiently covered, and a concise user-facing question.
- The server validates exact evidence and applies the competency state transition.
- The server, not free-form prompt instructions, selects the next competency.
- A competency is closed only when the model explicitly proposes closure AND the server confirms coverage of every required evidence dimension.
- A closed competency is not reopened for routine follow-up. Reopening requires material new evidence or a material contradiction.

## Lifecycle

| Status | Meaning |
| --- | --- |
| `not_started` | Planned but not yet explored |
| `in_progress` | Currently being explored |
| `needs_clarification` | A material ambiguity remains; keep the same competency active |
| `closed` | Evidence requirements were met and review is complete |
| `parked` | Review moved on without enough evidence; may be revisited after untouched competencies |
| `skipped` | Candidate explicitly chose to skip |
| `not_applicable` | The competency does not apply to the candidate's actual role |

A closed competency is not necessarily a high-scoring competency. Closure means the interview gathered enough evidence to make a fair assessment, including evidence of limited or absent experience where applicable.

## Selection rules

1. If the current competency is still `in_progress` or `needs_clarification`, pass its stable ID as `current_id` and keep that competency active.
2. Otherwise select required `not_started` competencies by descending priority, then stable ID.
3. Keep the current competency active only for a valid clarification.
4. After an assessed answer, close only if the required dimensions have verified evidence and the evaluator explicitly recommends closure.
5. Otherwise park the competency and move to an untouched competency. Do not immediately ask another question about the same competency.
6. After untouched required competencies are exhausted, a parked competency may be revisited if it still has question budget.
7. Skipped and closed competencies are never selected by the normal selector.
8. Social, pause, rephrase, simplify, and other non-answer turns do not consume the question budget.
9. Reopening a closed competency requires material new evidence or a material contradiction.

## Budgets

Each competency defaults to at most three substantive questions and one clarification. The planner may set tighter or wider budgets within validated bounds. Reaching a budget parks the competency; it does not fabricate a low score or mark the skill as absent.

## Evidence dimensions

The planner defines applicable and required dimensions per competency from the actual role and responsibilities. The default required dimensions are intentionally not hard-coded: practical execution may not apply to a supervisory or advisory competency, while responsibility may be central to a management competency.

Evidence dimensions supplied to the transition function must already have passed the interview state's exact-quote validation. Hypothetical scenarios must not count as past practical execution.

## Worker integration

The lifecycle is integrated into the experimental Worker on architecture/competency-lifecycle-v1:

- The model may propose competency metadata in state_update.competency_plan; the merge layer preserves server-owned statuses, counters, evidence, and active selection.
- Competency IDs must match the validated skill_key in structured skill memory so evidence dimensions can be derived from exact-quote-validated records.
- The Worker applies the model's requested outcome through the deterministic transition module. A missing or invalid outcome defaults to moving on rather than silently extending the same topic.
- Each pending question is tagged with its competency ID. When the model targets a different competency than the server selected, the Worker replaces that question with a safe, localized question for the selected competency.
- A role correction resets the role-specific competency plan and pending question bindings while preserving historical skill evidence.
- Every pending competency question is checked against the server-selected competency ID and either its canonical name or a precise localized alias in the question text; a mismatch is replaced with a localized deterministic question incorporating the competency's role-specific question focus.
- When every required competency is `closed` or `not_applicable`, assessment completeness is `complete`. If required competencies remain parked, skipped, or budget-exhausted, the interview stops with assessment completeness `incomplete`; it is never reported as fully assessed.
- Duplicate or retried turns do not advance lifecycle counters twice.

## Persistence and rollout

Version 1 is stored inside the existing interview_sessions.interview_state JSONB document. It introduces no database migration. The branch CI validates Worker syntax, the browser bundle, domain/contract tests, and the Worker-used deterministic competency orchestration boundary. This is an integration-contract test, not a full HTTP/Supabase end-to-end test. No production migration, merge, Worker deployment, or APK release is part of this change.

## Explicit non-goals

- No automatic numeric skill score from lifecycle status.
- No closure based only on years of experience, job title, confidence, or one unsupported claim.
- No automatic AI-authorship detection.
- No repeated candidate test loop to prove the bug.


## Validation log

- 2026-12-23: Re-triggered the isolated branch validation after refreshing the GitHub Actions test Supabase service-role secret. This run is intended to verify secret injection and, if configured, execute the disposable authenticated interview smoke test. Production resources remain out of scope.

- 2026-12-23: Added explicit service-key Authorization handling and step-level diagnostics to the disposable live smoke test after the first live run exposed REST authorization and follow-up timeout issues.


- 2026-12-23: Added localized competency aliases and role-specific question focus to strengthen question-to-competency binding. Added regression tests for multilingual alias acceptance and focused fallback generation.
