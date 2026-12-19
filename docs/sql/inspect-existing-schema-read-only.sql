-- Job Talent Discovery: READ-ONLY Supabase schema inspection
-- Paste into Supabase SQL Editor and run only when requested.
-- This query reads schema metadata only. It does not read candidate records,
-- interview contents, secrets, or modify any database object.

select jsonb_pretty(
  jsonb_build_object(
    'tables',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'table_name', n.nspname || '.' || c.relname,
          'rls_enabled', c.relrowsecurity,
          'rls_forced', c.relforcerowsecurity,
          'columns', (
            select coalesce(jsonb_agg(
              jsonb_build_object(
                'name', col.column_name,
                'type', col.data_type,
                'udt', col.udt_name,
                'nullable', col.is_nullable,
                'default', col.column_default
              ) order by col.ordinal_position
            ), '[]'::jsonb)
            from information_schema.columns col
            where col.table_schema = n.nspname
              and col.table_name = c.relname
          )
        ) order by c.relname
      )
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relkind in ('r', 'p')
        and (
          c.relname ilike '%interview%'
          or c.relname ilike '%candidate%'
          or c.relname ilike '%employer%'
          or c.relname ilike '%profile%'
          or c.relname ilike '%privacy%'
          or c.relname ilike '%assessment%'
          or c.relname ilike '%consent%'
          or c.relname ilike '%match%'
        )
    ), '[]'::jsonb),
    'policies',
    coalesce((
      select jsonb_agg(to_jsonb(p) order by p.tablename, p.policyname)
      from pg_policies p
      where p.schemaname = 'public'
        and (
          p.tablename ilike '%interview%'
          or p.tablename ilike '%candidate%'
          or p.tablename ilike '%employer%'
          or p.tablename ilike '%profile%'
          or p.tablename ilike '%privacy%'
          or p.tablename ilike '%assessment%'
          or p.tablename ilike '%consent%'
          or p.tablename ilike '%match%'
        )
    ), '[]'::jsonb),
    'grants',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'table_name', table_name,
          'grantee', grantee,
          'privilege', privilege_type,
          'grantable', is_grantable
        ) order by table_name, grantee, privilege_type
      )
      from information_schema.role_table_grants
      where table_schema = 'public'
        and grantee in ('anon', 'authenticated', 'service_role')
        and (
          table_name ilike '%interview%'
          or table_name ilike '%candidate%'
          or table_name ilike '%employer%'
          or table_name ilike '%profile%'
          or table_name ilike '%privacy%'
          or table_name ilike '%assessment%'
          or table_name ilike '%consent%'
          or table_name ilike '%match%'
        )
    ), '[]'::jsonb)
  )
) as jtd_schema_audit;
