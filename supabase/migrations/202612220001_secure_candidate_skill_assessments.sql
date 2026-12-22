-- Secure candidate skill assessments: candidates may read their own rows,
-- but only the trusted server (service_role) may create or update scores/evidence.

 drop policy if exists "Candidates can insert own skill assessments"
   on public.candidate_skill_assessments;
 drop policy if exists "Candidates can update own skill assessments"
   on public.candidate_skill_assessments;

 revoke insert, update on public.candidate_skill_assessments from authenticated;
 grant select on public.candidate_skill_assessments to authenticated;
 grant select, insert, update on public.candidate_skill_assessments to service_role;
