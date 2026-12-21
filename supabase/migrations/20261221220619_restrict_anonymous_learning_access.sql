-- Tighten AI Colleague v2 policies against Supabase anonymous Auth users.
drop policy if exists "candidate reads own learning consent" on public.candidate_learning_consents;
create policy "candidate reads own learning consent" on public.candidate_learning_consents for select to authenticated
using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "candidate inserts own learning consent" on public.candidate_learning_consents;
create policy "candidate inserts own learning consent" on public.candidate_learning_consents for insert to authenticated
with check ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "candidate updates own learning consent" on public.candidate_learning_consents;
create policy "candidate updates own learning consent" on public.candidate_learning_consents for update to authenticated
using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true')
with check ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');

drop policy if exists "candidate reads own learning observations" on public.learning_observations;
create policy "candidate reads own learning observations" on public.learning_observations for select to authenticated
using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "candidate inserts consented learning observations" on public.learning_observations;
create policy "candidate inserts consented learning observations" on public.learning_observations for insert to authenticated
with check (
 (select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true'
 and exists (select 1 from public.candidate_learning_consents c where c.user_id = (select auth.uid()) and c.shared_learning_enabled = true)
);
drop policy if exists "candidate deletes own learning observations" on public.learning_observations;
create policy "candidate deletes own learning observations" on public.learning_observations for delete to authenticated
using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');

drop policy if exists "authenticated reads approved role profiles" on public.role_profiles;
create policy "authenticated reads approved role profiles" on public.role_profiles for select to authenticated
using (lifecycle_status = 'approved' and (expires_at is null or expires_at > now()) and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "authenticated reads approved knowledge items" on public.knowledge_items;
create policy "authenticated reads approved knowledge items" on public.knowledge_items for select to authenticated
using (review_status = 'approved' and (expires_at is null or expires_at > now()) and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "authenticated reads approved interview methods" on public.interview_method_patterns;
create policy "authenticated reads approved interview methods" on public.interview_method_patterns for select to authenticated
using (review_status = 'approved' and (expires_at is null or expires_at > now()) and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "authenticated reads approved problem patterns" on public.occupational_problem_patterns;
create policy "authenticated reads approved problem patterns" on public.occupational_problem_patterns for select to authenticated
using (review_status = 'approved' and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "authenticated reads approved communication guides" on public.communication_guides;
create policy "authenticated reads approved communication guides" on public.communication_guides for select to authenticated
using (review_status = 'approved' and (expires_at is null or expires_at > now()) and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
drop policy if exists "authenticated reads active knowledge releases" on public.knowledge_releases;
create policy "authenticated reads active knowledge releases" on public.knowledge_releases for select to authenticated
using (release_status = 'active' and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true');
