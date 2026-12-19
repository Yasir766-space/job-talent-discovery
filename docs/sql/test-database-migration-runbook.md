# Isolated test database migration runbook

Status: prepared only. No migration in this runbook has been executed.

## Hard boundary

Use only the isolated test Supabase project configured for the architecture/test Worker. Do not run these scripts against production. Before writing any schema, create a recoverable database backup and retain the current schema, grants, RLS policies and row-count snapshots.

## Required order

This runbook targets the newly created, EMPTY isolated test Supabase project. The production database is a schema reference only: do not copy production rows, credentials, or personal data into the test project.

1. Confirm the Supabase dashboard project ref is the isolated test project (currently `exgfcxsqkfwtjeyhgkos`), not the production project. Record a schema snapshot/backup of the empty test project before applying changes.
2. Run `supabase/migrations/202612160000_test_baseline_schema.sql`. This creates the four legacy base tables observed in the production schema: `candidate_profiles`, `candidate_skills`, `interview_sessions`, and `skill_evidence`. It creates no user data.
3. Run `supabase/migrations/202612170001_candidate_skill_assessments.sql`.
4. Run `supabase/migrations/202612170002_employer_needs.sql`.
5. Run `docs/sql/next-read-only-preflight.sql` and inspect every result. In particular:
   - `mismatched_assessment_session_owners` must be zero.
   - orphaned assessment/session references must be zero.
   - verify the interview session columns and current policies match the assumptions in the migrations.
   - confirm the baseline and initial migration tables exist before proceeding.
6. Run `supabase/migrations/202612190001_interview_turn_idempotency.sql`.
7. Run `supabase/migrations/202612190002_assessment_server_authority.sql`.
8. Run `supabase/migrations/202612190003_private_matching_and_consent.sql`.
9. Run `supabase/migrations/202612190004_employer_turn_idempotency.sql`.
10. Run `supabase/migrations/202612190005_tighten_employer_needs_access.sql`.
11. Run the read-only verification scripts:
   - `docs/sql/verify-assessment-server-authority.sql`
   - `docs/sql/verify-private-matching.sql`
   - `docs/sql/verify-employer-turn-persistence.sql`
   - `docs/sql/verify-employer-needs-access.sql`
12. Re-run the preflight and compare row counts. Confirm no existing test interview, employer brief, or assessment rows were lost or reassigned.

Do not skip a migration or reorder them. The baseline and 170001/170002 establish the legacy tables required by the newer migrations. Migration 190001 creates the candidate turn ledger/RPCs; 190002 makes assessment writes server-authoritative; 190003 creates private opt-in matching, candidate privacy audit and invitation tables plus atomic privacy RPCs; 190004 creates employer turn persistence/RPCs; 190005 restricts employer-need table access to authenticated owner policies.

Stop if the project ref is not the isolated test project, if any migration fails, or if a verification result differs from the documented assumptions.
## Release prerequisites after SQL

- Confirm the test Worker has the required server-side Supabase service-role binding. Never copy it into browser configuration or Android assets.
- Run the architecture validator and Worker contract suite.
- Deploy only the isolated test Worker and test UI after all migrations and tests pass.
- Test with two separate registered accounts: one employer and one candidate. Test candidate discovery disabled by default, explicit opt-in, match results without identity/quotes, invitation delivery, decline, accept without identity, accept with identity, identity revocation, and discovery revocation.
- Verify cross-account session, employer need, match reference and invitation IDs are rejected.
- Install the Android test build and repeat the same core flows on a real device.

## Failure and rollback

Stop immediately if a migration fails or a verification query differs from the expected schema. Do not continue to the next migration. Capture the exact error and current database state. Prefer restoring the isolated test backup over improvised policy or grant changes. Do not drop new tables or re-enable candidate assessment writes without reviewing the migration and its dependent Worker code.

## Important limits

A successful schema migration does not create any approved role blueprint. Matching will remain safely blocked until a domain reviewer creates and approves a complete blueprint for a specific role family and work country. Do not approve AI-generated role criteria without human domain review. This runbook does not authorize Worker deployment, PR merge, Netlify deployment, Android release, or production changes.
