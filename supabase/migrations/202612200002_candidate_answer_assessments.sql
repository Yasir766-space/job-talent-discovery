-- Job Talent Discovery: per-answer quality and factual-consistency assessments.
-- Apply once to the TEST Supabase project before enabling durable score history.
-- Scores describe the evidence quality of one answer, not the candidate's overall ability.

create table if not exists public.candidate_answer_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  turn_index integer not null check (turn_index > 0),
  answer_excerpt text not null default '',
  score smallint check (score between 0 and 100),
  relevance smallint check (relevance between 0 and 4),
  specificity smallint check (specificity between 0 and 4),
  reasoning smallint check (reasoning between 0 and 4),
  technical_accuracy smallint check (technical_accuracy between 0 and 4),
  consistency smallint check (consistency between 0 and 4),
  confidence numeric(3,2) not null default 0 check (confidence between 0 and 1),
  status text not null
    check (status in ('assessed', 'needs_clarification', 'not_assessed')),
  concern_type text not null default 'none'
    check (concern_type in ('none', 'contradiction', 'technical_error', 'unsupported_claim', 'unclear', 'possible_joke', 'not_applicable')),
  explanation text not null default '',
  follow_up_question text,
  evidence_quote text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, turn_index)
);

create index if not exists candidate_answer_assessments_user_session_idx
  on public.candidate_answer_assessments(user_id, session_id, turn_index);

alter table public.candidate_answer_assessments enable row level security;

drop policy if exists "Candidates can read own answer assessments"
  on public.candidate_answer_assessments;
create policy "Candidates can read own answer assessments"
  on public.candidate_answer_assessments
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Candidates can insert own answer assessments"
  on public.candidate_answer_assessments;
create policy "Candidates can insert own answer assessments"
  on public.candidate_answer_assessments
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Candidates can update own answer assessments"
  on public.candidate_answer_assessments;
create policy "Candidates can update own answer assessments"
  on public.candidate_answer_assessments
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.candidate_answer_assessments to authenticated;
