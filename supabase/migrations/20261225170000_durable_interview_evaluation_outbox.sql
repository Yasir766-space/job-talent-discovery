-- Durable retryable outbox for candidate skill-evidence extraction.
-- The response receipt lifecycle remains unchanged; evaluation has its own state.

alter table public.interview_turn_requests
  add column if not exists evaluation_status text not null default 'not_required',
  add column if not exists evaluation_payload jsonb,
  add column if not exists evaluation_attempt_count integer not null default 0,
  add column if not exists evaluation_next_attempt_at timestamptz,
  add column if not exists evaluation_locked_until timestamptz,
  add column if not exists evaluation_last_error text,
  add column if not exists evaluation_completed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.interview_turn_requests'::regclass
      and conname = 'interview_turn_requests_evaluation_status_check'
  ) then
    alter table public.interview_turn_requests
      add constraint interview_turn_requests_evaluation_status_check
      check (evaluation_status in ('not_required', 'pending', 'processing', 'completed', 'failed'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.interview_turn_requests'::regclass
      and conname = 'interview_turn_requests_evaluation_attempt_count_check'
  ) then
    alter table public.interview_turn_requests
      add constraint interview_turn_requests_evaluation_attempt_count_check
      check (evaluation_attempt_count >= 0);
  end if;
end
$$;

create index if not exists interview_turn_requests_pending_evaluation_idx
  on public.interview_turn_requests (evaluation_next_attempt_at, created_at)
  where status = 'completed' and (evaluation_status = 'pending' or evaluation_status = 'processing');

create or replace function public.claim_pending_interview_evaluations(
  p_limit integer default 5,
  p_job_id uuid default null
)
returns table (
  id uuid,
  user_id uuid,
  session_id uuid,
  evaluation_payload jsonb,
  evaluation_attempt_count integer
)
language sql
security invoker
set search_path = public
as $$
  with candidates as (
    select r.id
    from public.interview_turn_requests r
    where r.status = 'completed'
      and (r.evaluation_status = 'pending' or (r.evaluation_status = 'processing' and r.evaluation_locked_until < now()))
      and (r.evaluation_next_attempt_at is null or r.evaluation_next_attempt_at <= now())
      and (r.evaluation_locked_until is null or r.evaluation_locked_until < now())
      and (p_job_id is null or r.id = p_job_id)
    order by r.created_at
    for update skip locked
    limit least(greatest(coalesce(p_limit, 5), 1), 20)
  ),
  claimed as (
    update public.interview_turn_requests r
    set evaluation_status = 'processing',
        evaluation_attempt_count = r.evaluation_attempt_count + 1,
        evaluation_locked_until = now() + interval '2 minutes',
        updated_at = now()
    from candidates c
    where r.id = c.id
    returning r.id, r.user_id, r.session_id, r.evaluation_payload, r.evaluation_attempt_count
  )
  select claimed.id, claimed.user_id, claimed.session_id,
         claimed.evaluation_payload, claimed.evaluation_attempt_count
  from claimed;
$$;

revoke all on function public.claim_pending_interview_evaluations(integer, uuid) from public, anon, authenticated;
grant execute on function public.claim_pending_interview_evaluations(integer, uuid) to service_role;
