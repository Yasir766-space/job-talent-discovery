-- Security hardening for interview state and assessment records.
-- Candidates may read their own data, but only the authenticated Worker using
-- the server-only Supabase secret key may mutate sessions or assessment rows.

alter table public.interview_sessions enable row level security;
drop policy if exists "Users manage own interviews" on public.interview_sessions;
drop policy if exists "Users read own interviews" on public.interview_sessions;
create policy "Users read own interviews"
  on public.interview_sessions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.interview_sessions from public, anon, authenticated;
grant select on table public.interview_sessions to authenticated;

alter table public.candidate_answer_assessments enable row level security;
drop policy if exists "Candidates can insert own answer assessments" on public.candidate_answer_assessments;
drop policy if exists "Candidates can update own answer assessments" on public.candidate_answer_assessments;
drop policy if exists "Candidates can read own answer assessments" on public.candidate_answer_assessments;
create policy "Candidates can read own answer assessments"
  on public.candidate_answer_assessments
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.candidate_answer_assessments from public, anon, authenticated;
grant select on table public.candidate_answer_assessments to authenticated;

alter table public.candidate_skill_assessments enable row level security;
revoke all on table public.candidate_skill_assessments from public, anon, authenticated;
grant select on table public.candidate_skill_assessments to authenticated;

-- The Worker verifies the caller's session ownership with the caller JWT,
-- then uses SUPABASE_SECRET_KEY for all writes. Never send that key to clients.
