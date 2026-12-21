revoke all on table public.knowledge_reviews from anon, authenticated;
grant select, insert on table public.knowledge_reviews to service_role;
notify pgrst, 'reload schema';
