-- Job Talent Discovery: structured, provisional skill evidence
-- Run once in Supabase SQL Editor.

create table if not exists public.candidate_skill_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  skill_key text not null,
  skill_name text not null,
  theory_level smallint check (theory_level between 0 and 4),
  reasoning_level smallint check (reasoning_level between 0 and 4),
  practical_level smallint check (practical_level between 0 and 4),
  responsibility_level smallint check (responsibility_level between 0 and 4),
  evidence jsonb not null default '[]'::jsonb,
  confidence numeric(3,2) check (confidence between 0 and 1),
  assessment_status text not null default 'early_evidence'
    check (assessment_status in ('early_evidence', 'needs_clarification', 'strong_evidence')),
  updated_at timestamptz not null default now(),
  unique (session_id, skill_key)
);

create index if not exists candidate_skill_assessments_user_id_idx
  on public.candidate_skill_assessments(user_id);

alter table public.candidate_skill_assessments enable row level security;

drop policy if exists "Candidates can read own skill assessments"
  on public.candidate_skill_assessments;
create policy "Candidates can read own skill assessments"
  on public.candidate_skill_assessments
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Candidates can insert own skill assessments"
  on public.candidate_skill_assessments;
create policy "Candidates can insert own skill assessments"
  on public.candidate_skill_assessments
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Candidates can update own skill assessments"
  on public.candidate_skill_assessments;
create policy "Candidates can update own skill assessments"
  on public.candidate_skill_assessments
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.candidate_skill_assessments to authenticated;
