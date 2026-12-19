-- Read-only verification for 202612190001_interview_turn_idempotency.sql.
-- Run only AFTER the migration has been reviewed and intentionally applied.
-- No data is modified by this script.

select
  to_regclass('public.interview_turn_requests') as turn_ledger_table,
  to_regprocedure('public.jtd_begin_interview_turn(uuid,uuid,text,jsonb)') as begin_rpc,
  to_regprocedure('public.jtd_complete_interview_turn(uuid,uuid,text,text)') as complete_rpc;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'interview_turn_requests';

select
  grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'interview_turn_requests'
order by grantee, privilege_type;

select
  p.proname,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('jtd_begin_interview_turn', 'jtd_complete_interview_turn')
order by p.proname;

select
  indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'interview_turn_requests'
order by indexname;

select
  conname, contype, pg_get_constraintdef(oid) as definition, convalidated
from pg_constraint
where conrelid = 'public.interview_turn_requests'::regclass
order by conname;

-- Expected:
-- * RLS enabled and forced.
-- * No anon/authenticated table grants and no client policies.
-- * Both RPCs executable by service_role only.
-- * Partial unique index allows at most one pending turn per session.
-- * FK to auth.users and interview_sessions, plus key/message/status checks.
