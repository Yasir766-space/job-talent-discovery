-- PostgREST DELETE filters require SELECT on the filtered column.
-- Keep this narrow: the cleanup service can inspect only user_id on these tables.
grant select (user_id) on table
  public.skill_evidence,
  public.candidate_profiles,
  public.candidate_skills
to service_role;
