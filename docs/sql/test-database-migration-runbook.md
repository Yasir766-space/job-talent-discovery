# Isolated test database migration runbook

Status: prepared only. No migration in this runbook has been executed.

## Hard boundary

Use only the isolated test Supabase project configured for the architecture/test Worker. Do not run these scripts against production. Before writing any schema, create a recoverable database backup and retain the current schema, grants, RLS policies and row-count snapshots.

## Required order

1. Run `docs/sql/next-read-only-preflight.sql` and inspect every result. In particular:
   - `mismatched_assessment_session_owners` must be zero.
   - orphaned assessment/session references must be zero.
   - verify the interview session columns and current policies match the assumptions in the migrations.
2. Run `supabase/migrations/202612190001_interview_turn_idempotency.sql`.
3. Run `supabase/migrations/202612190002_assessment_server_authority.sql`.
4. Run `supabase/migrations/202612190003_private_matching_and_consent.sql`.
5. Run `supabase/migrations/202612190004_employer_turn_idempotency.sql`.
6. Run `supabase/migrations/202612190005_tighten_employer_needs_access.sql`.
7. Run the read-only verification scripts:
   - `docs/sql/verify-assessment-server-authority.sql`
   - `docs/sql/verify-private-matching.sql`
   - `docs/sql/verify-employer-turn-persistence.sql`
   - `docs/sql/verify-employer-needs-access.sql`
8. Re-run the preflight and compare row counts. Confirm no existing interview, employer brief, or assessment rows were lost or reassigned.

Do not skip a migration or reorder them. Migration 001 creates the candidate turn ledger/RPCs; 002 makes assessment writes server-authoritative; 003 creates private opt-in matching, candidate privacy audit and invitation tables plus atomic privacy RPCs; 004 creates employer turn persistence/RPCs; 005 restricts employer-need table access to authenticated owner policies.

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
