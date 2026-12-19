-- Job Talent Discovery: READ-ONLY constraints/indexes/triggers audit
-- Metadata only: no row data is read and no database object is modified.
with target_tables as (
  select c.oid, n.nspname, c.relname
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and c.relname in (
      'candidate_profiles',
      'candidate_skill_assessments',
      'candidate_skills',
      'employer_needs',
      'interview_sessions'
    )
)
select jsonb_pretty(jsonb_build_object(
  'constraints', coalesce((
    select jsonb_agg(jsonb_build_object(
      'table_name', t.nspname || '.' || t.relname,
      'constraint_name', con.conname,
      'constraint_type', con.contype,
      'definition', pg_get_constraintdef(con.oid, true),
      'validated', con.convalidated
    ) order by t.relname, con.conname)
    from target_tables t
    join pg_constraint con on con.conrelid = t.oid
  ), '[]'::jsonb),
  'indexes', coalesce((
    select jsonb_agg(jsonb_build_object(
      'table_name', t.nspname || '.' || t.relname,
      'index_name', i.indexname,
      'index_definition', i.indexdef
    ) order by t.relname, i.indexname)
    from target_tables t
    join pg_indexes i
      on i.schemaname = t.nspname
     and i.tablename = t.relname
  ), '[]'::jsonb),
  'triggers', coalesce((
    select jsonb_agg(jsonb_build_object(
      'table_name', t.nspname || '.' || t.relname,
      'trigger_name', tr.tgname,
      'enabled_state', tr.tgenabled,
      'definition', pg_get_triggerdef(tr.oid, true)
    ) order by t.relname, tr.tgname)
    from target_tables t
    join pg_trigger tr
      on tr.tgrelid = t.oid
     and not tr.tgisinternal
  ), '[]'::jsonb),
  'schema_privileges', coalesce((
    select jsonb_agg(jsonb_build_object(
      'grantee', coalesce(r.rolname, 'PUBLIC'),
      'privilege', a.privilege_type,
      'grantable', a.is_grantable
    ) order by coalesce(r.rolname, 'PUBLIC'), a.privilege_type)
    from pg_namespace ns
    cross join lateral aclexplode(
      coalesce(ns.nspacl, acldefault('n', ns.nspowner))
    ) as a
    left join pg_roles r on r.oid = a.grantee
    where ns.nspname = 'public'
      and r.rolname in ('anon', 'authenticated', 'service_role')
  ), '[]'::jsonb)
)) as jtd_constraints_audit;
