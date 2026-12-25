-- Structured, versioned interview memory for the candidate orchestrator.
-- Existing transcript data remains unchanged; ownership remains protected by the
-- existing interview_sessions RLS policy.
alter table public.interview_sessions
  add column if not exists interview_state jsonb not null
  default '{
    "schema_version": 1,
    "phase": "context",
    "current_focus": null,
    "candidate_context": {
      "current_work": null,
      "target_role": null,
      "work_setting": null,
      "responsibilities": [],
      "decision_authority": null
    },
    "skills": [],
    "confirmed_facts": [],
    "unverified_claims": [],
    "contradictions": [],
    "open_questions": [],
    "asked_questions": [],
    "last_processed_turn": 0
  }'::jsonb;

alter table public.interview_sessions
  add column if not exists state_updated_at timestamptz not null default now();

-- Support the owner-filtered session lookup and keep the RLS predicate efficient.
create index if not exists interview_sessions_user_id_idx
  on public.interview_sessions (user_id);

drop policy if exists "Users manage own interviews" on public.interview_sessions;
create policy "Users manage own interviews"
  on public.interview_sessions
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
