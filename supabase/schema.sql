-- SmartWebLens Admin & Team Portal — Supabase Schema
-- Run this SQL once in: Supabase Dashboard -> SQL Editor -> New Query -> Run

create table if not exists public.swl_store (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Keep Row Level Security enabled with NO public anon policies.
-- All reads/writes go strictly through Next.js server API routes
-- using SUPABASE_SERVICE_ROLE_KEY (never exposed to the browser).
alter table public.swl_store enable row level security;

-- Ensure server-side service_role always has full access
grant usage on schema public to service_role;
grant all privileges on table public.swl_store to service_role;

-- Optional helper trigger to auto-update updated_at
create or replace function public.swl_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_swl_store_updated_at on public.swl_store;
create trigger trg_swl_store_updated_at
  before update on public.swl_store
  for each row execute function public.swl_touch_updated_at();
