-- AI Colleague v2 shared knowledge and governed learning (TEST PROJECT ONLY)
create table if not exists public.candidate_learning_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  shared_learning_enabled boolean not null default false,
  consent_version text not null default 'v1',
  updated_at timestamptz not null default now()
);

create table if not exists public.role_profiles (
  id uuid primary key default gen_random_uuid(),
  role_family text not null,
  specialty text,
  country text,
  work_setting text,
  version integer not null default 1 check (version > 0),
  lifecycle_status text not null default 'draft' check (lifecycle_status in ('draft','pending_review','approved','rejected','expired')),
  reviewed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (role_family, specialty, country, work_setting, version)
);

create table if not exists public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  role_profile_id uuid references public.role_profiles(id) on delete set null,
  title text not null check (char_length(title) between 2 and 180),
  summary text not null check (char_length(summary) between 2 and 6000),
  knowledge_type text not null check (knowledge_type in ('verified_knowledge','validated_practical_experience','unverified_observation','local_regulation','interview_method')),
  source_type text not null check (source_type in ('official','standards_body','manufacturer','academic','industry','field_experience','candidate_observation')),
  source_url text,
  source_publisher text,
  source_date date,
  review_status text not null default 'draft' check (review_status in ('draft','pending_review','approved','rejected','expired')),
  confidence numeric(4,3) not null default 0 check (confidence between 0 and 1),
  tags text[] not null default '{}',
  parent_ids uuid[] not null default '{}',
  reviewed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_document tsvector generated always as (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(summary,''))) stored,
  check (review_status <> 'approved' or reviewed_at is not null),
  check (knowledge_type <> 'verified_knowledge' or (source_url is not null and source_publisher is not null))
);

create table if not exists public.learning_observations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_family text not null,
  specialty text,
  country text,
  learning_stream text not null check (learning_stream in ('occupational_knowledge','interview_method','answer_elicitation','system_error')),
  observation text not null check (char_length(observation) between 2 and 4000),
  evidence_excerpt text not null check (char_length(evidence_excerpt) between 2 and 1200),
  fingerprint text not null,
  validation_status text not null default 'pending_validation' check (validation_status in ('pending_validation','verified_knowledge','validated_practical_experience','rejected')),
  review_status text not null default 'pending_review' check (review_status in ('pending_review','approved','rejected')),
  published boolean not null default false check (published = false),
  created_at timestamptz not null default now(),
  unique (user_id, fingerprint)
);

create table if not exists public.interview_method_patterns (
  id uuid primary key default gen_random_uuid(),
  role_family text not null,
  specialty text,
  locale text,
  seniority_segment text,
  target_competency text not null,
  question_intent text not null,
  formulation_strategy text not null,
  evidence_yield numeric(4,3) check (evidence_yield between 0 and 1),
  clarity_score numeric(4,3) check (clarity_score between 0 and 1),
  friction_score numeric(4,3) check (friction_score between 0 and 1),
  sample_count integer not null default 0 check (sample_count >= 0),
  review_status text not null default 'draft' check (review_status in ('draft','pending_review','approved','rejected','expired')),
  reviewed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.occupational_problem_patterns (
  id uuid primary key default gen_random_uuid(),
  role_family text not null,
  specialty text,
  country text,
  work_setting text,
  period_start date,
  period_end date,
  cohort_denominator integer not null check (cohort_denominator > 0),
  distinct_problem_reports integer not null default 0 check (distinct_problem_reports >= 0),
  distinct_credible_solvers integer not null default 0 check (distinct_credible_solvers >= 0),
  criticality smallint not null default 0 check (criticality between 0 and 5),
  evidence_strength numeric(4,3) not null default 0 check (evidence_strength between 0 and 1),
  review_status text not null default 'draft' check (review_status in ('draft','pending_review','approved','rejected','expired')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (distinct_problem_reports <= cohort_denominator),
  check (distinct_credible_solvers <= cohort_denominator)
);

create table if not exists public.communication_guides (
  id uuid primary key default gen_random_uuid(),
  locale text not null,
  professional_context text,
  style_key text not null check (style_key in ('friendly','formal','casual','direct','humorous')),
  guidance text not null,
  evidence_summary text,
  review_status text not null default 'draft' check (review_status in ('draft','pending_review','approved','rejected','expired')),
  reviewed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.knowledge_releases (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  release_status text not null default 'draft' check (release_status in ('draft','testing','active','rolled_back','retired')),
  manifest jsonb not null default '{}'::jsonb,
  regression_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  activated_at timestamptz
);

create table if not exists public.knowledge_reviews (
  id uuid primary key default gen_random_uuid(),
  target_table text not null,
  target_id uuid not null,
  reviewer_id uuid references auth.users(id) on delete set null,
  decision text not null check (decision in ('approved','rejected','needs_revision')),
  reason text,
  reviewed_at timestamptz not null default now()
);

create index if not exists knowledge_items_search_idx on public.knowledge_items using gin(search_document);
create index if not exists knowledge_items_scope_idx on public.knowledge_items(review_status, knowledge_type, expires_at);
create index if not exists role_profiles_scope_idx on public.role_profiles(role_family, specialty, country, lifecycle_status);
create index if not exists learning_observations_user_idx on public.learning_observations(user_id, created_at desc);
create index if not exists interview_method_patterns_scope_idx on public.interview_method_patterns(role_family, specialty, locale, review_status);
create index if not exists occupational_problem_scope_idx on public.occupational_problem_patterns(role_family, specialty, country, review_status);
create index if not exists communication_guides_locale_idx on public.communication_guides(locale, review_status);

alter table public.candidate_learning_consents enable row level security;
alter table public.role_profiles enable row level security;
alter table public.knowledge_items enable row level security;
alter table public.learning_observations enable row level security;
alter table public.interview_method_patterns enable row level security;
alter table public.occupational_problem_patterns enable row level security;
alter table public.communication_guides enable row level security;
alter table public.knowledge_releases enable row level security;
alter table public.knowledge_reviews enable row level security;

drop policy if exists "candidate reads own learning consent" on public.candidate_learning_consents;
create policy "candidate reads own learning consent" on public.candidate_learning_consents for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "candidate inserts own learning consent" on public.candidate_learning_consents;
create policy "candidate inserts own learning consent" on public.candidate_learning_consents for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "candidate updates own learning consent" on public.candidate_learning_consents;
create policy "candidate updates own learning consent" on public.candidate_learning_consents for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "candidate reads own learning observations" on public.learning_observations;
create policy "candidate reads own learning observations" on public.learning_observations for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "candidate inserts consented learning observations" on public.learning_observations;
create policy "candidate inserts consented learning observations" on public.learning_observations for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (
    select 1 from public.candidate_learning_consents c
    where c.user_id = (select auth.uid()) and c.shared_learning_enabled = true
  )
);
drop policy if exists "candidate deletes own learning observations" on public.learning_observations;
create policy "candidate deletes own learning observations" on public.learning_observations for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "authenticated reads approved role profiles" on public.role_profiles;
create policy "authenticated reads approved role profiles" on public.role_profiles for select to authenticated using (lifecycle_status = 'approved' and (expires_at is null or expires_at > now()));
drop policy if exists "authenticated reads approved knowledge items" on public.knowledge_items;
create policy "authenticated reads approved knowledge items" on public.knowledge_items for select to authenticated using (review_status = 'approved' and (expires_at is null or expires_at > now()));
drop policy if exists "authenticated reads approved interview methods" on public.interview_method_patterns;
create policy "authenticated reads approved interview methods" on public.interview_method_patterns for select to authenticated using (review_status = 'approved' and (expires_at is null or expires_at > now()));
drop policy if exists "authenticated reads approved problem patterns" on public.occupational_problem_patterns;
create policy "authenticated reads approved problem patterns" on public.occupational_problem_patterns for select to authenticated using (review_status = 'approved');
drop policy if exists "authenticated reads approved communication guides" on public.communication_guides;
create policy "authenticated reads approved communication guides" on public.communication_guides for select to authenticated using (review_status = 'approved' and (expires_at is null or expires_at > now()));
drop policy if exists "authenticated reads active knowledge releases" on public.knowledge_releases;
create policy "authenticated reads active knowledge releases" on public.knowledge_releases for select to authenticated using (release_status = 'active');

revoke all on public.candidate_learning_consents, public.role_profiles, public.knowledge_items, public.learning_observations, public.interview_method_patterns, public.occupational_problem_patterns, public.communication_guides, public.knowledge_releases, public.knowledge_reviews from anon;
grant select, insert, update on public.candidate_learning_consents to authenticated;
grant select, insert, delete on public.learning_observations to authenticated;
grant select on public.role_profiles, public.knowledge_items, public.interview_method_patterns, public.occupational_problem_patterns, public.communication_guides, public.knowledge_releases to authenticated;
revoke all on public.knowledge_reviews from anon, authenticated;
grant all on public.candidate_learning_consents, public.role_profiles, public.knowledge_items, public.learning_observations, public.interview_method_patterns, public.occupational_problem_patterns, public.communication_guides, public.knowledge_releases, public.knowledge_reviews to service_role;
