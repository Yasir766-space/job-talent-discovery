-- Assessment scores and evidence are server-generated.
-- Candidates may read their own assessment, but cannot write or alter it.

drop policy if exists "Candidates can insert own skill assessments"
  on public.candidate_skill_assessments;
drop policy if exists "Candidates can update own skill assessments"
  on public.candidate_skill_assessments;

revoke insert, update, delete on public.candidate_skill_assessments
  from anon, authenticated;
grant select on public.candidate_skill_assessments to authenticated;
grant select, insert, update, delete on public.candidate_skill_assessments
  to service_role;
