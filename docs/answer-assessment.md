# Per-answer assessment — test environment

Each candidate message receives an independent, provisional review. This is an evidence-quality score for that answer, not a score of the person's overall ability, honesty, intelligence or employability.

## Dimensions

- Relevance to the question (20% weight)
- Specificity and evidence (20%)
- Reasoning where the question calls for it (25%)
- Technical/factual accuracy when a checkable claim is made (25%)
- Consistency with earlier answers when there is a meaningful comparison (10%)

The score is calculated from applicable dimensions only. A dimension marked not applicable is excluded rather than treated as zero. Greetings and messages that cannot reasonably be assessed are marked not assessed.

A material technical error, contradiction, unclear statement, unsupported claim or possible joke can trigger one respectful clarification question. The system must not infer dishonesty from one unusual answer. Missing evidence is not proof of weak ability.

## Storage

The test UI keeps a local device cache so answer scores remain visible even before the new database migration is applied. Durable account-linked history requires applying:

`supabase/migrations/202612200002_candidate_answer_assessments.sql`

Apply this SQL only to the **test Supabase project** first. It creates a row-level-security protected table; candidates can read and write only their own assessment rows. Do not apply to production until the schema and privacy model have been reviewed.

If the table is not present, the Worker still returns the current answer review and the app stores it locally; durable database history will not be available until the migration is applied.
