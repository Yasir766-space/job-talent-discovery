-- JTD test security hardening
-- Prepared for review only. This file has NOT been applied to Supabase.
-- Scope: remove client TRUNCATE, make assessment writes server-only, and bind
-- every assessment row to the owner of its interview session.

begin;

-- RLS does not restrict TRUNCATE. Remove this privilege from all current
-- public tables for both public-facing API roles.
revoke truncate on all tables in schema public from anon, authenticated;

-- Assessment values are trusted system output, not candidate-editable data.
drop policy if exists "Candidates can insert own answer assessments"
  on public.candidate_answer_assessments;
drop policy if exists "Candidates can update own answer assessments"
  on public.candidate_answer_assessments;

revoke all privileges on table public.candidate_answer_assessments
  from anon, authenticated;
grant select on table public.candidate_answer_assessments to authenticated;
grant select, insert, update on table public.candidate_answer_assessments
  to service_role;

-- Skill assessments are also written only by the trusted server.
revoke all privileges on table public.candidate_skill_assessments
  from anon, authenticated;
grant select on table public.candidate_skill_assessments to authenticated;
grant select, insert, update on table public.candidate_skill_assessments
  to service_role;

-- Employer hiring briefs must never be accessible to the anonymous role.
-- Authenticated access remains owner-scoped by the existing RLS policies.
revoke all privileges on table public.employer_needs from anon;
revoke all privileges on table public.employer_needs from authenticated;
grant select, insert, update on table public.employer_needs to authenticated;

-- Add a referenced unique key so assessment ownership can be enforced by
-- the database, not merely trusted to application-side filters.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.interview_sessions'::regclass
      and conname = 'interview_sessions_id_user_id_key'
  ) then
    alter table public.interview_sessions
      add constraint interview_sessions_id_user_id_key unique (id, user_id);
  end if;
end
$$;

-- Replace the separate session_id foreign keys with composite ownership FKs.
alter table public.candidate_answer_assessments
  drop constraint if exists candidate_answer_assessments_session_id_fkey;

alter table public.candidate_skill_assessments
  drop constraint if exists candidate_skill_assessments_session_id_fkey;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.candidate_answer_assessments'::regclass
      and conname = 'candidate_answer_assessments_session_owner_fkey'
  ) then
    alter table public.candidate_answer_assessments
      add constraint candidate_answer_assessments_session_owner_fkey
      foreign key (session_id, user_id)
      references public.interview_sessions (id, user_id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.candidate_skill_assessments'::regclass
      and conname = 'candidate_skill_assessments_session_owner_fkey'
  ) then
    alter table public.candidate_skill_assessments
      add constraint candidate_skill_assessments_session_owner_fkey
      foreign key (session_id, user_id)
      references public.interview_sessions (id, user_id)
      on delete cascade;
  end if;
end
$$;

commit;
