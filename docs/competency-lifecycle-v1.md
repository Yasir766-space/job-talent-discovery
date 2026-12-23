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

## Persistence and rollout

Version 1 is a pure, deterministic module intended to be stored inside the existing `interview_sessions.interview_state` JSONB document. It introduces no database migration. Worker integration is a separate step and must atomically persist the updated competency plan, interview state, answer assessment, and next-question decision. No production migration or deployment is part of this change.

## Explicit non-goals

- No automatic numeric skill score from lifecycle status.
- No closure based only on years of experience, job title, confidence, or one unsupported claim.
- No automatic AI-authorship detection.
- No repeated candidate test loop to prove the bug.
