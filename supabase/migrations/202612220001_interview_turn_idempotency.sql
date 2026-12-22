-- Idempotency ledger for candidate interview turns.
-- No client policies: only the trusted Worker service role may read/write this table.

create table if not exists public.interview_turn_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  turn_id uuid not null,
  session_id uuid references public.interview_sessions(id) on delete cascade,
  request_hash text not null,
  status text not null default 'processing'
    check (status in ('processing', 'completed')),
  response_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, turn_id),
  check (
    (status = 'processing' and response_payload is null)
    or
    (status = 'completed' and response_payload is not null)
  )
);

create index if not exists interview_turn_requests_session_idx
  on public.interview_turn_requests(session_id);

alter table public.interview_turn_requests enable row level security;
revoke all on public.interview_turn_requests from anon, authenticated;
grant select, insert, update, delete on public.interview_turn_requests to service_role;
