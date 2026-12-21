create policy "Service role can manage knowledge review audit"
on public.knowledge_reviews
for all
to service_role
using (true)
with check (true);
