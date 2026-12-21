create or replace function public.review_knowledge_item(
  p_target_table text,
  p_target_id uuid,
  p_decision text,
  p_reason text,
  p_reviewer_id uuid
) returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_new_status text;
  v_item public.knowledge_items%rowtype;
  v_role public.role_profiles%rowtype;
begin
  if p_target_table not in ('role_profiles', 'knowledge_items') then
    raise exception 'Unsupported review target';
  end if;
  if p_decision not in ('approved', 'rejected', 'needs_revision') then
    raise exception 'Unsupported review decision';
  end if;
  if p_reviewer_id is null then
    raise exception 'Reviewer identity is required';
  end if;

  v_new_status := case p_decision
    when 'approved' then 'approved'
    when 'rejected' then 'rejected'
    else 'draft'
  end;

  if p_target_table = 'role_profiles' then
    select * into v_role from public.role_profiles where id = p_target_id for update;
    if not found then raise exception 'Review target not found'; end if;
    if v_role.lifecycle_status <> 'pending_review' then
      raise exception 'Only pending role profiles can be reviewed';
    end if;
    update public.role_profiles
      set lifecycle_status = v_new_status, reviewed_at = now()
      where id = p_target_id and lifecycle_status = 'pending_review';
  else
    select * into v_item from public.knowledge_items where id = p_target_id for update;
    if not found then raise exception 'Review target not found'; end if;
    if v_item.review_status <> 'pending_review' then
      raise exception 'Only pending knowledge items can be reviewed';
    end if;
    if p_decision = 'approved' and v_item.role_profile_id is not null then
      select * into v_role from public.role_profiles where id = v_item.role_profile_id;
      if not found or v_role.lifecycle_status <> 'approved' then
        raise exception 'Approve the parent role profile before approving its knowledge';
      end if;
    end if;
    if p_decision = 'approved' and v_item.knowledge_type = 'verified_knowledge' then
      if coalesce(v_item.source_url, '') !~ '^https://' or coalesce(v_item.source_publisher, '') = '' then
        raise exception 'Verified knowledge requires an HTTPS source URL and publisher';
      end if;
    end if;
    update public.knowledge_items
      set review_status = v_new_status, reviewed_at = now(), updated_at = now()
      where id = p_target_id and review_status = 'pending_review';
  end if;

  if not found then raise exception 'Review status changed concurrently'; end if;

  insert into public.knowledge_reviews
    (target_table, target_id, reviewer_id, decision, reason, reviewed_at)
  values
    (p_target_table, p_target_id, p_reviewer_id, p_decision,
     nullif(left(coalesce(p_reason, ''), 1000), ''), now());

  return jsonb_build_object('ok', true, 'target_table', p_target_table,
    'target_id', p_target_id, 'decision', p_decision, 'status', v_new_status);
end;
$$;

revoke all on function public.review_knowledge_item(text, uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.review_knowledge_item(text, uuid, text, text, uuid) to service_role;