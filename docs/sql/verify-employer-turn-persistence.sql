-- Read-only verification after migration 202612190004_employer_turn_idempotency.sql.
-- Returns schema and aggregate counts only.

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'employer_turn_requests';

select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'employer_turn_requests'
order by ordinal_position;

select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename = 'employer_turn_requests';

select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'employer_turn_requests'
  and grantee in ('anon','authenticated','service_role')
order by grantee, privilege_type;

select
  count(*) as employer_turn_requests_total,
  count(*) filter (where status = 'pending') as employer_turns_pending,
  count(*) filter (where status = 'completed') as employer_turns_completed
from public.employer_turn_requests;
