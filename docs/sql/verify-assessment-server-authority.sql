-- Read-only verification for 202612190002_assessment_server_authority.sql.
select
  grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'candidate_skill_assessments'
order by grantee, privilege_type;

select
  policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'candidate_skill_assessments'
order by policyname;

select
  has_table_privilege('anon', 'public.candidate_skill_assessments', 'INSERT') as anon_can_insert,
  has_table_privilege('anon', 'public.candidate_skill_assessments', 'UPDATE') as anon_can_update,
  has_table_privilege('authenticated', 'public.candidate_skill_assessments', 'INSERT') as authenticated_can_insert,
  has_table_privilege('authenticated', 'public.candidate_skill_assessments', 'UPDATE') as authenticated_can_update,
  has_table_privilege('authenticated', 'public.candidate_skill_assessments', 'SELECT') as authenticated_can_select,
  has_table_privilege('service_role', 'public.candidate_skill_assessments', 'INSERT') as service_role_can_insert,
  has_table_privilege('service_role', 'public.candidate_skill_assessments', 'UPDATE') as service_role_can_update;

-- Expected:
-- anon/authenticated cannot INSERT or UPDATE.
-- authenticated can SELECT only through the existing own-row RLS policy.
-- service_role can SELECT/INSERT/UPDATE; the Worker must validate session ownership.
