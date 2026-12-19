-- Tighten employer hiring-brief access after the experimental UI moved to Worker APIs.
-- The legacy Worker route still uses the caller's authenticated JWT; anonymous Supabase Auth
-- sessions have role=authenticated and remain subject to auth.uid() ownership checks.
-- Do not apply to production as part of this test rollout.

alter table public.employer_needs enable row level security;

drop policy if exists "Employers can view own needs" on public.employer_needs;
drop policy if exists "Employers can insert own needs" on public.employer_needs;
drop policy if exists "Employers can update own needs" on public.employer_needs;

create policy "Employers can view own needs"
  on public.employer_needs for select to authenticated
  using (auth.uid() = user_id);

create policy "Employers can insert own needs"
  on public.employer_needs for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Employers can update own needs"
  on public.employer_needs for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.employer_needs from public, anon, authenticated;
grant select, insert, update on public.employer_needs to authenticated;
grant select, insert, update, delete on public.employer_needs to service_role;
