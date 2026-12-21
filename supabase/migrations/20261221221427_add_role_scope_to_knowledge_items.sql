alter table public.knowledge_items
  add column if not exists role_family text,
  add column if not exists specialty text,
  add column if not exists country text,
  add column if not exists work_setting text;

update public.knowledge_items ki
set role_family = rp.role_family,
    specialty = coalesce(ki.specialty, rp.specialty),
    country = coalesce(ki.country, rp.country),
    work_setting = coalesce(ki.work_setting, rp.work_setting)
from public.role_profiles rp
where ki.role_profile_id = rp.id
  and ki.role_family is null;

create index if not exists knowledge_items_role_scope_idx
on public.knowledge_items(role_family, specialty, country, work_setting, review_status);

drop policy if exists "authenticated reads approved knowledge items" on public.knowledge_items;
create policy "authenticated reads approved knowledge items" on public.knowledge_items for select to authenticated
using (
 review_status = 'approved'
 and (expires_at is null or expires_at > now())
 and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true'
 and (
   role_profile_id is null
   or exists (
     select 1 from public.role_profiles rp
     where rp.id = knowledge_items.role_profile_id
       and rp.lifecycle_status = 'approved'
       and (rp.expires_at is null or rp.expires_at > now())
   )
 )
);
