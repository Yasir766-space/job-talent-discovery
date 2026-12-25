-- Turn sequencing and lease ownership for durable per-answer assessment.
alter table public.interview_turn_requests
  add column if not exists turn_index integer,
  add column if not exists evaluation_lock_token uuid;

drop function if exists public.claim_pending_interview_evaluations(integer, uuid);

create function public.claim_pending_interview_evaluations(
  p_limit integer default 5,
  p_job_id uuid default null
)
returns table (
  id uuid,
  user_id uuid,
  session_id uuid,
  turn_index integer,
  evaluation_payload jsonb,
  evaluation_attempt_count integer,
  evaluation_lock_token uuid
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
        evaluation_locked_until = now() + interval '3 minutes',
        evaluation_lock_token = gen_random_uuid(),
        updated_at = now()
    from candidates c
    where r.id = c.id
    returning r.id, r.user_id, r.session_id, r.turn_index,
              r.evaluation_payload, r.evaluation_attempt_count, r.evaluation_lock_token
  )
  select claimed.id, claimed.user_id, claimed.session_id, claimed.turn_index,
         claimed.evaluation_payload, claimed.evaluation_attempt_count, claimed.evaluation_lock_token
  from claimed;
$$;

revoke all on function public.claim_pending_interview_evaluations(integer, uuid) from public, anon, authenticated;
grant execute on function public.claim_pending_interview_evaluations(integer, uuid) to service_role;
