-- Read-only verification after migration 202612190003_private_matching_and_consent.sql.
-- Returns schema/security metadata and aggregate counts only; no candidate identities or message content.

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'role_blueprints',
    'candidate_discovery_consents',
    'candidate_privacy_events',
    'match_runs',
    'match_candidates',
    'candidate_invitations'
  )
order by c.relname;

select
  table_name,
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'role_blueprints',
    'candidate_discovery_consents',
    'candidate_privacy_events',
    'match_runs',
    'match_candidates',
    'candidate_invitations'
  )
order by table_name, ordinal_position;

select
  tablename,
  policyname,
  cmd,
  roles
from pg_policies
where schemaname = 'public'
  and tablename in (
    'role_blueprints',
    'candidate_discovery_consents',
    'candidate_privacy_events',
    'match_runs',
    'match_candidates',
    'candidate_invitations'
  )
order by tablename, policyname;

select
  table_name,
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'role_blueprints',
    'candidate_discovery_consents',
    'candidate_privacy_events',
    'match_runs',
    'match_candidates',
    'candidate_invitations'
  )
  and grantee in ('anon', 'authenticated', 'service_role')
order by table_name, grantee, privilege_type;

select
  (select count(*) from public.role_blueprints) as role_blueprints_total,
  (select count(*) from public.role_blueprints where status = 'approved' and enabled = true) as approved_enabled_blueprints,
  (select count(*) from public.candidate_discovery_consents where discoverable = true) as opted_in_candidates,
  (select count(*) from public.candidate_privacy_events) as privacy_audit_events,
  (select count(*) from public.match_runs) as match_runs_total,
  (select count(*) from public.match_candidates) as anonymous_match_records,
  (select count(*) from public.candidate_invitations where status = 'pending') as pending_invitations,
  (select count(*) from public.candidate_invitations where status = 'accepted' and identity_shared_at is not null) as accepted_with_identity_sharing;

select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('jtd_set_candidate_discovery_consent', 'jtd_decide_candidate_invitation')
order by p.proname;
