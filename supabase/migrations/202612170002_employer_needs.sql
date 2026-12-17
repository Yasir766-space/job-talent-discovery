create table if not exists public.employer_needs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_name text,
  conversation_history jsonb not null default '[]'::jsonb,
  hiring_brief jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','ready','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists employer_needs_user_updated_idx
  on public.employer_needs (user_id, updated_at desc);

alter table public.employer_needs enable row level security;

drop policy if exists "Employers can view own needs" on public.employer_needs;
create policy "Employers can view own needs"
  on public.employer_needs for select
  using (auth.uid() = user_id);

drop policy if exists "Employers can insert own needs" on public.employer_needs;
create policy "Employers can insert own needs"
  on public.employer_needs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Employers can update own needs" on public.employer_needs;
create policy "Employers can update own needs"
  on public.employer_needs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
