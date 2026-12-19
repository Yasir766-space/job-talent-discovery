-- Job Talent Discovery: atomic, server-authoritative interview turn storage.
-- Additive migration. Do NOT run until the documented read-only preflight and backup are complete.
-- The Worker must call these RPCs with the Supabase service-role key only after verifying
-- the caller's bearer token and deriving p_user_id from /auth/v1/user.

create table if not exists public.interview_turn_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null,
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  request_message jsonb not null,
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'failed')),
  assistant_reply text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, idempotency_key),
  constraint interview_turn_requests_key_length
    check (length(idempotency_key) between 16 and 128),
  constraint interview_turn_requests_message_object
    check (jsonb_typeof(request_message) = 'object')
);

create index if not exists interview_turn_requests_session_created_idx
  on public.interview_turn_requests(session_id, created_at desc);

alter table public.interview_turn_requests enable row level security;
alter table public.interview_turn_requests force row level security;

-- No client policies: only the trusted Worker/service role may use this ledger.
revoke all on public.interview_turn_requests from anon, authenticated;
grant select, insert, update, delete on public.interview_turn_requests to service_role;

create unique index if not exists interview_turn_requests_one_pending_per_session_idx
  on public.interview_turn_requests(session_id)
  where status = 'pending';

create or replace function public.jtd_begin_interview_turn(
  p_user_id uuid,
  p_session_id uuid,
  p_idempotency_key text,
  p_message jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_history jsonb;
  v_existing public.interview_turn_requests%rowtype;
begin
  if p_user_id is null
     or p_idempotency_key is null
     or length(p_idempotency_key) not between 16 and 128
     or jsonb_typeof(p_message) <> 'object'
     or jsonb_typeof(p_message->'content') is distinct from 'string'
     or coalesce(length(trim(p_message->>'content')), 0) not between 1 and 4000
     or coalesce(p_message->>'role', '') <> 'user' then
    raise exception 'invalid interview turn request' using errcode = '22023';
  end if;

  -- Serialize retries of the same key before creating a session.
  perform pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':' || p_idempotency_key, 0)
  );

  select * into v_existing
  from public.interview_turn_requests r
  where r.user_id = p_user_id and r.idempotency_key = p_idempotency_key
  for update;

  if found then
    if p_session_id is not null and v_existing.session_id <> p_session_id then
      raise exception 'idempotency key reused with different session' using errcode = '22023';
    end if;
    if v_existing.request_message <> p_message then
      raise exception 'idempotency key reused with different request' using errcode = '22023';
    end if;
    select s.id, coalesce(s.conversation_history, '[]'::jsonb)
      into v_session_id, v_history
    from public.interview_sessions s
    where s.id = v_existing.session_id and s.user_id = p_user_id
    for update;
    if v_session_id is null then
      raise exception 'interview session ownership mismatch' using errcode = '42501';
    end if;
    return jsonb_build_object(
      'session_id', v_session_id,
      'history', v_history,
      'status', v_existing.status,
      'reply', v_existing.assistant_reply,
      'replayed', true
    );
  end if;

  if p_session_id is null then
    insert into public.interview_sessions(user_id, status, conversation_history)
    values (p_user_id, 'in_progress', '[]'::jsonb)
    returning id, conversation_history into v_session_id, v_history;
  else
    select s.id, coalesce(s.conversation_history, '[]'::jsonb)
      into v_session_id, v_history
    from public.interview_sessions s
    where s.id = p_session_id and s.user_id = p_user_id
    for update;
    if v_session_id is null then
      raise exception 'interview session not found' using errcode = '42501';
    end if;
  end if;

  if exists (
    select 1 from public.interview_turn_requests r
    where r.session_id = v_session_id and r.status = 'pending'
  ) then
    raise exception 'another interview turn is still processing' using errcode = '55P03';
  end if;

  insert into public.interview_turn_requests(
    user_id, idempotency_key, session_id, request_message
  ) values (p_user_id, p_idempotency_key, v_session_id, p_message);

  v_history := v_history || jsonb_build_array(p_message);
  update public.interview_sessions
    set conversation_history = v_history
    where id = v_session_id and user_id = p_user_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'history', v_history,
    'status', 'pending',
    'reply', null,
    'replayed', false
  );
end;
$$;

create or replace function public.jtd_complete_interview_turn(
  p_user_id uuid,
  p_session_id uuid,
  p_idempotency_key text,
  p_assistant_reply text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.interview_turn_requests%rowtype;
  v_history jsonb;
begin
  if p_user_id is null or p_session_id is null
     or p_idempotency_key is null
     or length(trim(coalesce(p_assistant_reply, ''))) not between 1 and 4000 then
    raise exception 'invalid interview completion' using errcode = '22023';
  end if;

  select * into v_request
  from public.interview_turn_requests r
  where r.user_id = p_user_id
    and r.session_id = p_session_id
    and r.idempotency_key = p_idempotency_key
  for update;

  if not found then
    raise exception 'interview turn request not found' using errcode = 'P0002';
  end if;

  if v_request.status = 'completed' then
    return jsonb_build_object(
      'session_id', p_session_id,
      'reply', v_request.assistant_reply,
      'replayed', true
    );
  end if;

  update public.interview_sessions
    set conversation_history = coalesce(conversation_history, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object(
        'role', 'assistant',
        'content', p_assistant_reply
      ))
    where id = p_session_id and user_id = p_user_id
    returning conversation_history into v_history;

  if v_history is null then
    raise exception 'interview session ownership mismatch' using errcode = '42501';
  end if;

  update public.interview_turn_requests
    set status = 'completed',
        assistant_reply = p_assistant_reply,
        completed_at = now()
    where user_id = p_user_id and idempotency_key = p_idempotency_key;

  return jsonb_build_object(
    'session_id', p_session_id,
    'reply', p_assistant_reply,
    'replayed', false
  );
end;
$$;

revoke all on function public.jtd_begin_interview_turn(uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.jtd_complete_interview_turn(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.jtd_begin_interview_turn(uuid, uuid, text, jsonb) to service_role;
grant execute on function public.jtd_complete_interview_turn(uuid, uuid, text, text) to service_role;

-- Operational note:
-- The caller must invoke begin/complete with service_role credentials only.
-- Candidate-facing API must never accept a client-supplied transcript/history.
-- Failed Groq calls leave a pending request; retry with the SAME idempotency key.
-- Retention/cleanup policy for completed request rows must be defined before launch.
