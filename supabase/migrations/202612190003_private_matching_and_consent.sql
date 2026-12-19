-- Job Talent Discovery: private discovery consent and reviewed matching foundation
-- Additive migration. Do NOT run against production before review and backup.
-- Matching is opt-in only. Candidate identity and raw interview evidence are never exposed by this schema.

create table if not exists public.role_blueprints (
  id uuid primary key default gen_random_uuid(),
  blueprint_id text not null,
  version text not null,
  role_family text not null,
  role_aliases text[] not null default '{}',
  seniority text not null,
  work_country text not null,
  language text not null,
  status text not null default 'draft' check (status in ('draft','approved','retired')),
  enabled boolean not null default false,
  blueprint_json jsonb not null,
  reviewer_id text,
  reviewed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (blueprint_id, version),
  check (status <> 'approved' or (enabled = true and reviewer_id is not null and reviewed_at is not null and expires_at is not null))
);

create index if not exists role_blueprints_lookup_idx
  on public.role_blueprints (status, enabled, work_country, role_family);

create table if not exists public.candidate_discovery_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  discoverable boolean not null default false,
  scope text not null default 'capability_summary_only'
    check (scope = 'capability_summary_only'),
  consent_version text not null default '1.0',
  granted_at timestamptz,
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),
  check (
    (discoverable = false) or
    (granted_at is not null and revoked_at is null)
  )
);

alter table public.role_blueprints enable row level security;
alter table public.candidate_discovery_consents enable row level security;

drop policy if exists "Candidates manage own discovery consent" on public.candidate_discovery_consents;

revoke all on public.role_blueprints from anon, authenticated;
grant select, insert, update, delete on public.role_blueprints to service_role;
-- Consent reads/writes go through the authenticated Worker so every change is audited atomically.
revoke all on public.candidate_discovery_consents from anon, authenticated;
grant select, insert, update, delete on public.candidate_discovery_consents to service_role;

create table if not exists public.match_runs (
  id uuid primary key default gen_random_uuid(),
  employer_user_id uuid not null references auth.users(id) on delete cascade,
  employer_need_id uuid not null references public.employer_needs(id) on delete cascade,
  role_blueprint_id uuid not null references public.role_blueprints(id),
  algorithm_version text not null,
  candidate_count integer not null default 0 check (candidate_count >= 0),
  status text not null default 'completed' check (status in ('completed','insufficient_data','failed')),
  created_at timestamptz not null default now()
);

create index if not exists match_runs_employer_idx
  on public.match_runs (employer_user_id, created_at desc);

create table if not exists public.match_candidates (
  id uuid primary key default gen_random_uuid(),
  match_run_id uuid not null references public.match_runs(id) on delete cascade,
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  capability_fit integer check (capability_fit between 0 and 100),
  evidence_coverage numeric(4,3) not null default 0 check (evidence_coverage between 0 and 1),
  fit_band text not null check (fit_band in ('promising','gaps_identified','insufficient_evidence')),
  critical_gaps text[] not null default '{}',
  reason_codes text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (match_run_id, candidate_user_id)
);

create index if not exists match_candidates_candidate_idx
  on public.match_candidates (candidate_user_id, created_at desc);

create table if not exists public.candidate_invitations (
  id uuid primary key default gen_random_uuid(),
  match_candidate_id uuid not null references public.match_candidates(id) on delete cascade,
  employer_user_id uuid not null references auth.users(id) on delete cascade,
  employer_need_id uuid not null references public.employer_needs(id) on delete cascade,
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','cancelled','expired')),
  message text,
  identity_shared_at timestamptz,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (match_candidate_id)
);

create index if not exists candidate_invitations_inbox_idx
  on public.candidate_invitations (candidate_user_id, status, created_at desc);
create index if not exists candidate_invitations_employer_idx
  on public.candidate_invitations (employer_user_id, created_at desc);

create table if not exists public.candidate_privacy_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('discovery_enabled','discovery_disabled','identity_shared','identity_sharing_revoked','identity_sharing_declined')),
  invitation_id uuid references public.candidate_invitations(id) on delete set null,
  scope text not null,
  consent_version text not null default '1.0',
  created_at timestamptz not null default now()
);

alter table public.match_runs enable row level security;
alter table public.match_candidates enable row level security;
alter table public.candidate_invitations enable row level security;

-- Private match and invitation rows are accessed only through ownership-checking Worker endpoints.
revoke all on public.match_runs, public.match_candidates, public.candidate_invitations from anon, authenticated;
grant select, insert, update, delete on public.match_runs, public.match_candidates, public.candidate_invitations to service_role;


alter table public.candidate_privacy_events enable row level security;
revoke all on public.candidate_privacy_events from anon, authenticated;
grant select, insert on public.candidate_privacy_events to service_role;


create or replace function public.jtd_set_candidate_discovery_consent(
  p_user_id uuid,
  p_discoverable boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consent public.candidate_discovery_consents%rowtype;
begin
  if p_user_id is null or p_discoverable is null then
    raise exception 'invalid discovery consent request' using errcode = '22023';
  end if;

  insert into public.candidate_discovery_consents(
    user_id, discoverable, scope, consent_version, granted_at, revoked_at, updated_at
  ) values (
    p_user_id, p_discoverable, 'capability_summary_only', '1.0',
    case when p_discoverable then now() else null end,
    case when p_discoverable then null else now() end,
    now()
  )
  on conflict (user_id) do update set
    discoverable = excluded.discoverable,
    scope = excluded.scope,
    consent_version = excluded.consent_version,
    granted_at = excluded.granted_at,
    revoked_at = excluded.revoked_at,
    updated_at = excluded.updated_at
  returning * into v_consent;

  insert into public.candidate_privacy_events(user_id, event_type, scope, consent_version)
  values (
    p_user_id,
    case when p_discoverable then 'discovery_enabled' else 'discovery_disabled' end,
    'capability_summary_only',
    '1.0'
  );

  if not p_discoverable then
    insert into public.candidate_privacy_events(user_id, invitation_id, event_type, scope, consent_version)
    select p_user_id, i.id, 'identity_sharing_revoked', 'invitation_identity', '1.0'
    from public.candidate_invitations i
    where i.candidate_user_id = p_user_id and i.identity_shared_at is not null;

    update public.candidate_invitations
      set status = 'cancelled', identity_shared_at = null
      where candidate_user_id = p_user_id and status = 'pending';
    update public.candidate_invitations
      set identity_shared_at = null
      where candidate_user_id = p_user_id and identity_shared_at is not null;
  end if;

  return jsonb_build_object(
    'discoverable', v_consent.discoverable,
    'scope', v_consent.scope,
    'consent_version', v_consent.consent_version,
    'granted_at', v_consent.granted_at,
    'revoked_at', v_consent.revoked_at,
    'updated_at', v_consent.updated_at
  );
end;
$$;

create or replace function public.jtd_decide_candidate_invitation(
  p_user_id uuid,
  p_invitation_id uuid,
  p_decision text,
  p_share_identity boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation public.candidate_invitations%rowtype;
  v_identity_shared boolean;
begin
  if p_user_id is null or p_invitation_id is null
     or p_decision is null or p_decision not in ('accept','decline')
     or p_share_identity is null
     or (p_decision = 'decline' and p_share_identity) then
    raise exception 'invalid invitation decision' using errcode = '22023';
  end if;

  select * into v_invitation
  from public.candidate_invitations i
  where i.id = p_invitation_id and i.candidate_user_id = p_user_id
  for update;

  if not found then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  if v_invitation.status in ('declined','cancelled','expired') then
    raise exception 'invitation is no longer active' using errcode = '55000';
  end if;

  v_identity_shared := p_decision = 'accept' and p_share_identity;
  if v_identity_shared and not exists (
    select 1 from public.candidate_discovery_consents c
    where c.user_id = p_user_id and c.discoverable = true
  ) then
    raise exception 'discovery consent is not active' using errcode = '42501';
  end if;

  update public.candidate_invitations
    set status = case when p_decision = 'accept' then 'accepted' else 'declined' end,
        decided_at = now(),
        identity_shared_at = case when v_identity_shared then now() else null end
    where id = p_invitation_id and candidate_user_id = p_user_id
    returning * into v_invitation;

  insert into public.candidate_privacy_events(
    user_id, invitation_id, event_type, scope, consent_version
  ) values (
    p_user_id, p_invitation_id,
    case when v_identity_shared then 'identity_shared' when p_decision = 'decline' then 'identity_sharing_declined' else 'identity_sharing_revoked' end,
    'invitation_identity',
    '1.0'
  );

  return jsonb_build_object(
    'status', v_invitation.status,
    'identity_shared', v_invitation.identity_shared_at is not null
  );
end;
$$;

revoke all on function public.jtd_set_candidate_discovery_consent(uuid, boolean) from public, anon, authenticated;
revoke all on function public.jtd_decide_candidate_invitation(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.jtd_set_candidate_discovery_consent(uuid, boolean) to service_role;
grant execute on function public.jtd_decide_candidate_invitation(uuid, uuid, text, boolean) to service_role;
