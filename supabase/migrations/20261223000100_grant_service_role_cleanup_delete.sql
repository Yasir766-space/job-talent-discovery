-- The live test cleanup uses the server-only secret key through PostgREST.
-- Grant DELETE only to service_role on the four owned-data tables that lacked it.
-- No anon/authenticated privileges or RLS policies are changed.
grant delete on table
  public.interview_sessions,
  public.candidate_profiles,
  public.candidate_skills,
  public.skill_evidence
to service_role;
