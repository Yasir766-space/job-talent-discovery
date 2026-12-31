-- Central, test-only AI monitor telemetry.
-- Candidate text and identity are intentionally excluded from the persisted payload.
create table if not exists public.jtd_ai_monitor_reports (
  trace_id text primary key,
  environment text not null check (environment = 'test'),
  outcome text not null check (outcome in ('failed', 'recovered')),
  ai_outcome text not null check (ai_outcome in ('ai_failed', 'ai_failed_recovered', 'ai_success')),
  started_at timestamptz,
  completed_at timestamptz,
  total_duration_ms integer check (total_duration_ms is null or total_duration_ms between 0 and 600000),
  worker_version text,
  report jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists jtd_ai_monitor_reports_created_at_idx
  on public.jtd_ai_monitor_reports (created_at desc);

alter table public.jtd_ai_monitor_reports enable row level security;

revoke all on table public.jtd_ai_monitor_reports from public, anon, authenticated;
grant insert on table public.jtd_ai_monitor_reports to service_role;
