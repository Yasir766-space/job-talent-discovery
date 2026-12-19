# jtd-test schema inventory — 2026-12-19

> **Artifact type:** read-only schema inventory / reconstruction reference.  
> **Not a database dump, not a complete schema.sql, and not independently restorable.**  
> **Project:** isolated Supabase test project `jtd-test`  
> **Supabase project ref:** `exgfcxsqkfwtjeyhgkos`  
> **Environment:** test only; never apply this document or test migrations to production.

## Collection method and scope

The inventory was collected from read-only queries run in the Supabase SQL Editor on 2026-12-19. It records the results supplied by the project owner for:
- columns and defaults;
- constraints and foreign keys;
- indexes;
- RLS enabled/forced flags;
- RLS policies;
- table grants;
- public-schema functions;
- triggers;
- custom enum/composite types;
- sequences.

No SQL writes, DDL, grants, policy changes, migrations, or deployments were performed as part of this inventory.

The test project was previously reported as empty by the read-only preflight: zero Auth users, zero candidate profile/skill rows, zero assessment rows, and no interview/employer rows. Re-run the preflight before relying on that status.

## Tables and columns

### public.candidate_profiles

| Column | Type | Nullable | Default |
|---|---|---:|---|
| user_id | uuid | NO | — |
| display_name | text | YES | — |
| current_status | text | YES | — |
| current_job_title | text | YES | — |
| target_roles | text[] | YES | '{}'::text[] |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

### public.candidate_skill_assessments

| Column | Type | Nullable | Default |
|---|---|---:|---|
| id | uuid | NO | gen_random_uuid() |
| user_id | uuid | NO | — |
| session_id | uuid | NO | — |
| skill_key | text | NO | — |
| skill_name | text | NO | — |
| theory_level | smallint | YES | — |
| reasoning_level | smallint | YES | — |
| practical_level | smallint | YES | — |
| responsibility_level | smallint | YES | — |
| evidence | jsonb | NO | '[]'::jsonb |
| confidence | numeric | YES | — |
| assessment_status | text | NO | 'early_evidence'::text |
| updated_at | timestamp with time zone | NO | now() |

### public.candidate_skills

| Column | Type | Nullable | Default |
|---|---|---:|---|
| id | uuid | NO | gen_random_uuid() |
| user_id | uuid | NO | — |
| skill_name | text | NO | — |
| theory_level | text | YES | — |
| analysis_level | text | YES | — |
| practical_solution_level | text | YES | — |
| execution_level | text | YES | — |
| experience_level | text | YES | — |
| decision_level | text | YES | — |
| confidence | numeric | YES | — |
| assessment_status | text | YES | 'needs_review'::text |
| evidence_summary | text | YES | — |
| created_at | timestamp with time zone | NO | now() |

### public.employer_needs

| Column | Type | Nullable | Default |
|---|---|---:|---|
| id | uuid | NO | gen_random_uuid() |
| user_id | uuid | NO | — |
| company_name | text | YES | — |
| conversation_history | jsonb | NO | '[]'::jsonb |
| hiring_brief | jsonb | NO | '{}'::jsonb |
| status | text | NO | 'draft'::text |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

### public.interview_sessions

| Column | Type | Nullable | Default |
|---|---|---:|---|
| id | uuid | NO | gen_random_uuid() |
| user_id | uuid | NO | — |
| status | text | NO | 'in_progress'::text |
| started_at | timestamp with time zone | NO | now() |
| completed_at | timestamp with time zone | YES | — |
| assessment_summary | jsonb | YES | '{}'::jsonb |
| conversation_history | jsonb | NO | '[]'::jsonb |

### public.skill_evidence

| Column | Type | Nullable | Default |
|---|---|---:|---|
| id | uuid | NO | gen_random_uuid() |
| user_id | uuid | NO | — |
| skill_id | uuid | NO | — |
| evidence_type | text | YES | — |
| evidence_content | text | NO | — |
| verification_status | text | YES | 'unverified'::text |
| created_at | timestamp with time zone | NO | now() |

## Constraints and relationships observed

- `candidate_profiles`: primary key on `user_id`; foreign key `user_id` to `auth.users(id)` is defined in the baseline migration.
- `candidate_skill_assessments`: primary key on `id`; unique constraint on `(session_id, skill_key)`; foreign keys on `session_id` to `interview_sessions(id)` and `user_id` to `auth.users(id)`.
- `candidate_skills`: primary key on `id`; unique constraint on `(user_id, skill_name)`; foreign key `user_id` to `auth.users(id)`.
- `employer_needs`: primary key on `id`; status check constraint; foreign key `user_id` to `auth.users(id)`.
- `interview_sessions`: primary key on `id`; foreign key `user_id` to `auth.users(id)`.
- `skill_evidence`: primary key on `id`; foreign keys `skill_id` to `candidate_skills(id)` and `user_id` to `auth.users(id)`.

The assessment table has separate user and session foreign keys. The observed constraints do **not** establish that the assessment's `user_id` is the same owner as the referenced interview session. Worker-side ownership validation remains required.

The SQL query used for constraint inventory joined constraint metadata in a way that repeated rows for multi-column unique constraints and did not display the referenced schema/table for Auth foreign keys. The relationships above are cross-checked against the checked-in baseline/additive migration definitions; this section is not a verbatim pg_dump.

## Indexes observed

- `candidate_profiles_pkey`: unique btree (`user_id`)
- `candidate_skill_assessments_pkey`: unique btree (`id`)
- `candidate_skill_assessments_session_id_skill_key_key`: unique btree (`session_id, skill_key`)
- `candidate_skill_assessments_user_id_idx`: btree (`user_id`)
- `candidate_skills_pkey`: unique btree (`id`)
- `candidate_skills_user_id_skill_name_key`: unique btree (`user_id, skill_name`)
- `employer_needs_pkey`: unique btree (`id`)
- `employer_needs_user_updated_idx`: btree (`user_id, updated_at DESC`)
- `interview_sessions_pkey`: unique btree (`id`)
- `skill_evidence_pkey`: unique btree (`id`)

No separate `interview_sessions(user_id)` index was present in the reported `pg_indexes` output.

## RLS state observed

RLS is enabled on all six public tables. FORCE ROW LEVEL SECURITY is false on all six.

| Table | RLS enabled | FORCE RLS |
|---|---:|---:|
| candidate_profiles | yes | no |
| candidate_skill_assessments | yes | no |
| candidate_skills | yes | no |
| employer_needs | yes | no |
| interview_sessions | yes | no |
| skill_evidence | yes | no |

## Policies observed

- `candidate_profiles`: `Users manage own profile`, PERMISSIVE, role `authenticated`, ALL; USING and WITH CHECK: `auth.uid() = user_id`.
- `candidate_skill_assessments`: `Candidates can insert own skill assessments`, INSERT to `authenticated`, WITH CHECK `auth.uid() = user_id`; `Candidates can read own skill assessments`, SELECT to `authenticated`, USING `auth.uid() = user_id`; `Candidates can update own skill assessments`, UPDATE to `authenticated`, USING and WITH CHECK `auth.uid() = user_id`.
- `candidate_skills`: `Users manage own skills`, PERMISSIVE, role `authenticated`, ALL; USING and WITH CHECK: `auth.uid() = user_id`.
- `employer_needs`: `Employers can insert own needs`, INSERT; `Employers can update own needs`, UPDATE; `Employers can view own needs`, SELECT. The reported `pg_policies` output lists role `{public}` for all three; each policy uses `auth.uid() = user_id` in the applicable WITH CHECK / USING expression.
- `interview_sessions`: `Users manage own interviews`, PERMISSIVE, role `authenticated`, ALL; USING and WITH CHECK: `auth.uid() = user_id`.
- `skill_evidence`: `Users manage own evidence`, PERMISSIVE, role `authenticated`, ALL; USING and WITH CHECK: `auth.uid() = user_id`.

## Table grants observed

The following are the reported grants from `information_schema.role_table_grants`. This is a snapshot of the query output, not a claim that every role has effective access after RLS.

| Table | Grantee | Privileges reported |
|---|---|---|
| candidate_profiles | postgres | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| candidate_skill_assessments | anon | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| candidate_skill_assessments | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| candidate_skill_assessments | postgres | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| candidate_skill_assessments | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| candidate_skills | postgres | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| employer_needs | anon | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| employer_needs | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| employer_needs | postgres | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| employer_needs | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| interview_sessions | authenticated | INSERT, SELECT, UPDATE |
| interview_sessions | postgres | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| interview_sessions | service_role | SELECT |
| skill_evidence | postgres | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |

**Important discrepancy to investigate before migration:** the observed grants for `candidate_skill_assessments` and `employer_needs` include broad privileges for `anon` and `authenticated`, while the checked-in migration files do not explicitly grant all of those privileges. The baseline migration also explicitly revokes direct access on several legacy tables. Possible default privileges / platform-level auto-grants need a separate read-only inspection. Do not infer the effective security posture from this table-grant report alone; review grants, policies, default privileges, and actual API behavior together.

## Functions, triggers, types, sequences

- Public-schema function inventory returned `rls_auto_enable`, reported as an event-trigger function with `SECURITY DEFINER = true`. The query listed functions in the public schema; it is not a complete inventory of all extension/system functions.
- No rows were returned by the query against `information_schema.triggers` for ordinary triggers in schema `public`.
- The custom-type query returned table composite row types for the six tables; no user-defined enum type was reported.
- No sequences were reported in schema `public`.

## Migration cross-check

The following checked-in migrations were inspected on branch `architecture/product-system-blueprint` and correspond to the current six-table layout:

1. `supabase/migrations/202612160000_test_baseline_schema.sql`
2. `supabase/migrations/202612170001_candidate_skill_assessments.sql`
3. `supabase/migrations/202612170002_employer_needs.sql`

This is a structural cross-check, not proof that the database has no manual or platform-generated changes. In particular, the grants discrepancy above requires follow-up.

Later migrations `202612190001` through `202612190005` were not executed as part of this inventory. No migration was run during this collection.

## Backup status and next requirements

- This Markdown inventory is **not** a PostgreSQL backup and cannot restore the database.
- No verified schema-only `pg_dump` or full database dump has been created or restore-tested.
- Do not proceed with the next migration until a genuine export has been created and its restore path is understood.
- Full dumps containing user data or Auth data must be encrypted and stored outside this Git repository. Never commit credentials, API keys, service-role keys, connection strings, or personal data.
- Before calling a future artifact a restorable schema backup, obtain a schema-only PostgreSQL dump using a supported Supabase CLI / `pg_dump` workflow, compare it against this inventory, and test restoration in a disposable isolated database.
