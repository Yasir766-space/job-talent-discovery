-- Read-only verification after migration 202612190005_tighten_employer_needs_access.sql.

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'employer_needs';

select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename = 'employer_needs'
order by policyname;

select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'employer_needs'
  and grantee in ('public','anon','authenticated','service_role')
order by grantee, privilege_type;
