-- Make candidate skill assessments server-authoritative.
-- Apply only after the Worker service-role write path is deployed and verified in test.
-- Candidate SELECT access remains unchanged for compatibility; INSERT/UPDATE are server-only.

do $$
declare
  policy_row record;
begin
  for policy_row in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'candidate_skill_assessments'
      and cmd in ('INSERT', 'UPDATE', 'ALL')
  loop
    execute format(
      'drop policy if exists %I on public.candidate_skill_assessments',
      policy_row.policyname
    );
  end loop;
end;
$$;

revoke insert, update on table public.candidate_skill_assessments from public, anon, authenticated;
grant select on table public.candidate_skill_assessments to authenticated;
grant select, insert, update on table public.candidate_skill_assessments to service_role;

-- RLS remains enabled. The existing candidate-owned SELECT policy is intentionally preserved.
-- No candidate-facing DELETE privilege is granted.
