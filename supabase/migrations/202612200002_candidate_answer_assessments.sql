-- Per-turn answer assessment snapshots.
-- Requires the existing interview_sessions base table and owner-scoped unique key.

create table if not exists public.candidate_answer_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  turn_index integer not null check (turn_index > 0),
  answer_excerpt text not null default '',
  score smallint check (score between 0 and 100),
  relevance smallint check (relevance between 0 and 4),
  specificity smallint check (specificity between 0 and 4),
  reasoning smallint check (reasoning between 0 and 4),
  technical_accuracy smallint check (technical_accuracy between 0 and 4),
  consistency smallint check (consistency between 0 and 4),
  confidence numeric(4,3) not null default 0 check (confidence between 0 and 1),
  status text not null check (status in ('assessed', 'needs_clarification', 'not_assessed')),
  concern_type text not null default 'none'
    check (concern_type in ('none', 'contradiction', 'technical_error', 'unsupported_claim', 'unclear', 'possible_joke', 'not_applicable')),
  explanation text not null default '',
  follow_up_question text,
  evidence_quote text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidate_answer_assessments_session_owner_fkey
    foreign key (session_id, user_id)
    references public.interview_sessions(id, user_id) on delete cascade,
  constraint candidate_answer_assessments_session_turn_key unique (session_id, turn_index),
  constraint candidate_answer_assessments_user_session_key unique (user_id, session_id, turn_index)
);

create index if not exists candidate_answer_assessments_user_session_idx
  on public.candidate_answer_assessments(user_id, session_id, turn_index);

alter table public.candidate_answer_assessments enable row level security;

drop policy if exists "Candidates can read own answer assessments"
  on public.candidate_answer_assessments;
create policy "Candidates can read own answer assessments"
  on public.candidate_answer_assessments
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.candidate_answer_assessments from public, anon, authenticated;
grant select on table public.candidate_answer_assessments to authenticated;
grant all on table public.candidate_answer_assessments to service_role;
