# Qualitative interview analysis — test phase

Numeric scoring is intentionally disabled during this phase.

## What remains active

- The interview orchestrator interprets the candidate's latest answer in the context of the exact question and prior conversation.
- It records concise, evidence-linked observations and distinguishes theoretical knowledge, diagnosis/reasoning, direct practical execution, responsibility and results.
- It chooses the next question from the current evidence gap and interview state.
- It may ask one focused clarification when a specific ambiguity or contradiction materially prevents understanding.
- Unclear or insufficient evidence remains unassessed; it is not converted into a low rating.
- A separate evidence-extraction step may retain exact candidate quotes by skill and evidence type, but it does not assign numeric skill levels or confidence scores.

## What is disabled

- Per-answer numeric scores and dimension ratings.
- The secondary Scoring Observer model call, which previously could override the orchestrator's decision and force another clarification.
- Numeric theory, reasoning, practical and responsibility levels in the skill evidence extractor.
- Numeric score displays in the candidate UI.

The existing database columns and historical rows are retained for compatibility. New qualitative answer records leave numeric score fields empty, and new skill evidence records leave numeric level fields empty. No database migration is required for this test-only change.

## Test objective

First verify that the system understands the candidate's meaning, preserves relevant evidence, and asks a sensible next question without being interrupted by scoring logic. A separate scoring model can be designed and added after qualitative analysis is stable.
