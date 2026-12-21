alter table public.learning_observations
  add column if not exists consent_version text not null default 'v1',
  add column if not exists consented_at timestamptz not null default now();