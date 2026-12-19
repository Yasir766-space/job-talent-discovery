-- Server-authoritative employer discovery turns with idempotent retry.
-- Additive migration. Run only on the isolated test database after backup and preflight.

create table if not exists public.employer_turn_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null,
  employer_need_id uuid not null references public.employer_needs(id) on delete cascade,
  request_message jsonb not null,
  status text not null default 'pending' check (status in ('pending','completed')),
  assistant_reply text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, idempotency_key),
  constraint employer_turn_requests_key_length check (length(idempotency_key) between 16 and 128),
  constraint employer_turn_requests_message_object check (jsonb_typeof(request_message) = 'object')
);

create index if not exists employer_turn_requests_need_created_idx
  on public.employer_turn_requests(employer_need_id, created_at desc);

create unique index if not exists employer_turn_requests_one_pending_per_need_idx
  on public.employer_turn_requests(employer_need_id)
  where status = 'pending';

alter table public.employer_turn_requests enable row level security;
alter table public.employer_turn_requests force row level security;
revoke all on public.employer_turn_requests from public, anon, authenticated;
grant select, insert, update, delete on public.employer_turn_requests to service_role;

create or replace function public.jtd_begin_employer_turn(
  p_user_id uuid,
  p_need_id uuid,
  p_idempotency_key text,
  p_message jsonb,
  p_company_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_need_id uuid;
  v_history jsonb;
  v_existing public.employer_turn_requests%rowtype;
begin
  if p_user_id is null
     or p_idempotency_key is null
     or length(p_idempotency_key) not between 16 and 128
     or jsonb_typeof(p_message) <> 'object'
     or jsonb_typeof(p_message->'content') is distinct from 'string'
     or coalesce(length(trim(p_message->>'content')), 0) not between 1 and 4000
     or coalesce(p_message->>'role', '') <> 'user' then
    raise exception 'invalid employer turn request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_idempotency_key, 0));

  select * into v_existing
  from public.employer_turn_requests r
  where r.user_id = p_user_id and r.idempotency_key = p_idempotency_key
  for update;

  if found then
    if p_need_id is not null and v_existing.employer_need_id <> p_need_id then
      raise exception 'idempotency key reused with different employer need' using errcode = '22023';
    end if;
    if v_existing.request_message <> p_message then
      raise exception 'idempotency key reused with different request' using errcode = '22023';
    end if;
    select n.id, coalesce(n.conversation_history, '[]'::jsonb)
      into v_need_id, v_history
    from public.employer_needs n
    where n.id = v_existing.employer_need_id and n.user_id = p_user_id
    for update;
    if v_need_id is null then
      raise exception 'employer need ownership mismatch' using errcode = '42501';
    end if;
    return jsonb_build_object(
      'employer_need_id', v_need_id,
      'history', v_history,
      'status', v_existing.status,
      'reply', v_existing.assistant_reply,
      'replayed', true
    );
  end if;

  if p_need_id is null then
    insert into public.employer_needs(user_id, company_name, conversation_history, hiring_brief, status)
    values (p_user_id, nullif(trim(coalesce(p_company_name, '')), ''), '[]'::jsonb, '{}'::jsonb, 'draft')
    returning id, conversation_history into v_need_id, v_history;
  else
    select n.id, coalesce(n.conversation_history, '[]'::jsonb)
      into v_need_id, v_history
    from public.employer_needs n
    where n.id = p_need_id and n.user_id = p_user_id
    for update;
    if v_need_id is null then
      raise exception 'employer need not found' using errcode = '42501';
    end if;
  end if;

  if exists (
    select 1 from public.employer_turn_requests r
    where r.employer_need_id = v_need_id and r.status = 'pending'
  ) then
    raise exception 'another employer turn is still processing' using errcode = '55P03';
  end if;

  insert into public.employer_turn_requests(user_id, idempotency_key, employer_need_id, request_message)
  values (p_user_id, p_idempotency_key, v_need_id, p_message);

  v_history := v_history || jsonb_build_array(p_message);
  update public.employer_needs
    set conversation_history = v_history,
        company_name = coalesce(nullif(trim(coalesce(p_company_name, '')), ''), company_name),
        updated_at = now()
    where id = v_need_id and user_id = p_user_id;

  return jsonb_build_object(
    'employer_need_id', v_need_id,
    'history', v_history,
    'status', 'pending',
    'reply', null,
    'replayed', false
  );
end;
$$;

create or replace function public.jtd_complete_employer_turn(
  p_user_id uuid,
  p_need_id uuid,
  p_idempotency_key text,
  p_assistant_reply text,
  p_hiring_brief jsonb,
  p_need_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.employer_turn_requests%rowtype;
  v_history jsonb;
begin
  if p_user_id is null or p_need_id is null
     or p_idempotency_key is null
     or length(trim(coalesce(p_assistant_reply, ''))) not between 1 and 4000
     or jsonb_typeof(p_hiring_brief) is distinct from 'object'
     or p_need_status is null or p_need_status not in ('draft','ready') then
    raise exception 'invalid employer turn completion' using errcode = '22023';
  end if;

  select * into v_request
  from public.employer_turn_requests r
  where r.user_id = p_user_id
    and r.employer_need_id = p_need_id
    and r.idempotency_key = p_idempotency_key
  for update;

  if not found then
    raise exception 'employer turn request not found' using errcode = 'P0002';
  end if;

  if v_request.status = 'completed' then
    return jsonb_build_object('employer_need_id', p_need_id, 'reply', v_request.assistant_reply, 'replayed', true);
  end if;

  update public.employer_needs
    set conversation_history = coalesce(conversation_history, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object('role','assistant','content',p_assistant_reply)),
      hiring_brief = p_hiring_brief,
      status = p_need_status,
      updated_at = now()
    where id = p_need_id and user_id = p_user_id
    returning conversation_history into v_history;

  if v_history is null then
    raise exception 'employer need ownership mismatch' using errcode = '42501';
  end if;

  update public.employer_turn_requests
    set status = 'completed', assistant_reply = p_assistant_reply, completed_at = now()
    where user_id = p_user_id and idempotency_key = p_idempotency_key;

  return jsonb_build_object('employer_need_id', p_need_id, 'reply', p_assistant_reply, 'replayed', false);
end;
$$;

revoke all on function public.jtd_begin_employer_turn(uuid, uuid, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.jtd_complete_employer_turn(uuid, uuid, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.jtd_begin_employer_turn(uuid, uuid, text, jsonb, text) to service_role;
grant execute on function public.jtd_complete_employer_turn(uuid, uuid, text, text, jsonb, text) to service_role;
