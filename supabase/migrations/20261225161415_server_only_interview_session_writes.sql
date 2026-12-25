-- Server-only writes for candidate interview sessions and assessment records.
-- The caller JWT is used to verify ownership and read private rows. The Worker
-- then uses SUPABASE_SECRET_KEY for session and assessment mutations.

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
grant select, insert, update on table public.interview_sessions to service_role;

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
grant select, insert, update on table public.candidate_answer_assessments to service_role;

alter table public.candidate_skill_assessments enable row level security;
revoke all on table public.candidate_skill_assessments from public, anon, authenticated;
grant select on table public.candidate_skill_assessments to authenticated;
grant select, insert, update on table public.candidate_skill_assessments to service_role;

-- Secret keys map to service_role. Never expose this key to browser or APK code.
