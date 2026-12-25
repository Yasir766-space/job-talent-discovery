-- Preserve compatibility with the currently deployed production Worker.
-- Session history is candidate-owned and may be inserted/updated by that
-- Worker using the caller JWT. Assessment/evidence rows remain server-only.
-- The hardened test Worker also uses its server-only secret for these writes.

alter table public.interview_sessions enable row level security;

drop policy if exists "Users manage own interviews" on public.interview_sessions;
drop policy if exists "Users read own interviews" on public.interview_sessions;

create policy "Users read own interviews"
  on public.interview_sessions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert own interviews"
  on public.interview_sessions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update own interviews"
  on public.interview_sessions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on table public.interview_sessions to authenticated;
