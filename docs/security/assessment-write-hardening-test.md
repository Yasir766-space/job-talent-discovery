# JTD test security hardening — review and rollout notes

**Status:** prepared on security/assessment-write-hardening-test; not deployed and not applied to Supabase.

## Scope

1. Remove TRUNCATE from anon and authenticated on all current public tables.
2. Make candidate_answer_assessments and candidate_skill_assessments read-only to signed-in candidates. Their writes are performed by the test Worker only.
3. Revoke all access to employer_needs from anon; retain owner-scoped authenticated SELECT/INSERT/UPDATE.
4. Add composite foreign keys so each assessment's (session_id, user_id) must match the same owner on interview_sessions.
5. Use a server-only Supabase secret key for assessment writes, after verifying session ownership with the caller's user JWT.

## Important safety boundaries

- Target project is the test project exgfcxsqkfwtjeyhgkos only.
- Target Worker is the test Worker:
  https://job-talent-discovery-admin-test.yaserg271.workers.dev
- Do not apply this migration to the production Supabase project or deploy this branch to the production Worker.
- No database migration has been run by this change. No Worker deployment has been made.
- Never commit, paste into chat, or return SUPABASE_SECRET_KEY to the browser or APK.

## Required test Worker secret

The Worker code expects a Supabase new-format secret key beginning with sb_secret_.

In Cloudflare, open the test Worker only:
https://dash.cloudflare.com/?to=workers/overview

Then open job-talent-discovery-admin-test → Settings → Variables and Secrets → Add → Secret:

- Name: SUPABASE_SECRET_KEY
- Value: the test Supabase project's secret key from Supabase Project Settings → API Keys.

Do not add this secret to GitHub, Wrangler config committed to the repository, APK settings, or any client-side environment. The Worker sends this key only in the apikey header for the two assessment tables. It does not send a user bearer token with the secret-key request.

The Worker separately checks the session using the caller's user JWT before making a privileged write. If the secret is missing or the ownership check fails, assessment persistence is skipped; the conversational response is still returned.

## Proposed application order — not yet performed

1. Review this branch and its draft PR.
2. Confirm the sb_secret_ key exists for the test Supabase project and add it only to the test Worker.
3. Apply supabase/migrations/20261225000100_harden_assessment_writes_and_truncate.sql to the test Supabase project only.
4. Deploy this branch to the test Worker only.
5. Verify /api/health reports supabaseSecretKeyConfigured: true.
6. Run the post-migration checks below, then test candidate interview writes and employer brief writes.

## Post-migration SQL checks

\`\`\`sql
-- Must return no rows.
select c.relname as table_name, r.rolname as role_name
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join pg_roles r
where n.nspname = 'public'
  and c.relkind = 'r'
  and r.rolname in ('anon', 'authenticated')
  and has_table_privilege(r.rolname, c.oid, 'TRUNCATE')
order by c.relname, r.rolname;

-- Must show SELECT only for authenticated; no anon access.
select
  has_table_privilege('anon', 'public.candidate_answer_assessments', 'SELECT') as anon_answer_select,
  has_table_privilege('authenticated', 'public.candidate_answer_assessments', 'SELECT') as candidate_answer_select,
  has_table_privilege('authenticated', 'public.candidate_answer_assessments', 'INSERT') as candidate_answer_insert,
  has_table_privilege('authenticated', 'public.candidate_answer_assessments', 'UPDATE') as candidate_answer_update,
  has_table_privilege('authenticated', 'public.candidate_skill_assessments', 'INSERT') as candidate_skill_insert,
  has_table_privilege('anon', 'public.employer_needs', 'SELECT') as anon_employer_select;

-- Both composite ownership foreign keys must exist.
select conrelid::regclass as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conname in (
  'candidate_answer_assessments_session_owner_fkey',
  'candidate_skill_assessments_session_owner_fkey'
)
order by conname;
\`\`\`

Expected privilege results: candidate SELECT on both assessment tables is true; candidate INSERT/UPDATE is false; anon SELECT on answer assessments and employer needs is false. The two composite foreign keys must be present.

## Functional test checklist

- Candidate can sign in, start an interview, continue an existing session, and receive the next AI question.
- Answer assessment is saved and visible to the same candidate, but direct candidate INSERT/UPDATE/DELETE is denied.
- Skill assessment is saved by the Worker and visible to the same candidate.
- A request with a session ID owned by another user cannot trigger a privileged assessment write.
- Employer can create and update their own hiring brief; anonymous requests cannot read or write employer needs.
- No production Supabase project or production Worker is touched.
