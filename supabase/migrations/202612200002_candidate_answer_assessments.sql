-- Job Talent Discovery: per-answer quality and factual-consistency assessments.
-- TEST environment migration. Durable scores describe one answer's evidence quality,
-- not the candidate's overall ability.
--
-- This file is kept idempotent because the schema was provisioned and verified
-- directly in the isolated jtd-test Supabase project during the test rollout.

create table if not exists public.candidate_answer_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  turn_index integer not null check (turn_index > 0),
  answer_excerpt text not null default '',
  score integer check (score between 0 and 100),
  relevance smallint check (relevance between 0 and 4),
  specificity smallint check (specificity between 0 and 4),
  reasoning smallint check (reasoning between 0 and 4),
  technical_accuracy smallint check (technical_accuracy between 0 and 4),
  consistency smallint check (consistency between 0 and 4),
  confidence numeric(3,2) not null default 0 check (confidence between 0 and 1),
  status text not null check (status in ('assessed', 'needs_clarification', 'not_assessed')),
  concern_type text not null default 'none'
    check (concern_type in ('none', 'contradiction', 'technical_error', 'unsupported_claim', 'unclear', 'possible_joke', 'not_applicable')),
  explanation text not null default '',
  follow_up_question text,
  evidence_quote text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidate_answer_assessments_session_turn_key unique (session_id, turn_index)
);

alter table public.candidate_answer_assessments
  add column if not exists created_at timestamptz not null default now();

create index if not exists candidate_answer_assessments_user_session_idx
  on public.candidate_answer_assessments(user_id, session_id, turn_index);

alter table public.candidate_answer_assessments enable row level security;

drop policy if exists "Candidates can read own answer assessments"
  on public.candidate_answer_assessments;
create policy "Candidates can read own answer assessments"
  on public.candidate_answer_assessments
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Candidates can insert own answer assessments"
  on public.candidate_answer_assessments;
create policy "Candidates can insert own answer assessments"
  on public.candidate_answer_assessments
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Candidates can update own answer assessments"
  on public.candidate_answer_assessments;
create policy "Candidates can update own answer assessments"
  on public.candidate_answer_assessments
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.candidate_answer_assessments from public, anon;
grant select, insert, update on table public.candidate_answer_assessments to authenticated;

-- Skill assessment rows are also accessed only with a verified user JWT.
revoke all on table public.candidate_skill_assessments from anon;
grant select, insert, update on table public.candidate_skill_assessments to authenticated;

-- PostgreSQL event triggers invoke this function internally; it is not an RPC.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
