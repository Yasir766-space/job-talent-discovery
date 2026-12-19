-- Job Talent Discovery: isolated-test baseline schema.
-- Recreates the four legacy public tables required by the current application and
-- the additive migrations. This migration is for the EMPTY isolated test project only.
-- It intentionally creates no user rows and copies no production data.
-- Do not run against production.

create table if not exists public.candidate_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  current_status text,
  current_job_title text,
  target_roles text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.candidate_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_name text not null,
  theory_level text,
  analysis_level text,
  practical_solution_level text,
  execution_level text,
  experience_level text,
  decision_level text,
  confidence numeric(4,3),
  assessment_status text default 'needs_review',
  evidence_summary text,
  created_at timestamptz not null default now(),
  constraint candidate_skills_user_id_skill_name_key unique (user_id, skill_name)
);

create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'in_progress',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  assessment_summary jsonb default '{}'::jsonb,
  conversation_history jsonb not null default '[]'::jsonb
);

create table if not exists public.skill_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_id uuid not null references public.candidate_skills(id) on delete cascade,
  evidence_type text,
  evidence_content text not null,
  verification_status text default 'unverified',
  created_at timestamptz not null default now()
);

create index if not exists candidate_skills_user_id_skill_name_key
  on public.candidate_skills(user_id, skill_name);
-- The UNIQUE constraint above creates this index automatically; the explicit
-- statement is intentionally omitted if the constraint-created index already exists.

alter table public.candidate_profiles enable row level security;
alter table public.candidate_skills enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.skill_evidence enable row level security;

drop policy if exists "Users manage own profile" on public.candidate_profiles;
create policy "Users manage own profile"
  on public.candidate_profiles for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own skills" on public.candidate_skills;
create policy "Users manage own skills"
  on public.candidate_skills for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own interviews" on public.interview_sessions;
create policy "Users manage own interviews"
  on public.interview_sessions for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own evidence" on public.skill_evidence;
create policy "Users manage own evidence"
  on public.skill_evidence for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Preserve the effective legacy access relevant to the current app.
-- Profile/skill/evidence tables have RLS policies but no direct CRUD grants.
revoke all on public.candidate_profiles, public.candidate_skills, public.skill_evidence
  from anon, authenticated, service_role;
grant select, insert, update on public.interview_sessions to authenticated;
grant select on public.interview_sessions to service_role;
revoke all on public.interview_sessions from anon;

