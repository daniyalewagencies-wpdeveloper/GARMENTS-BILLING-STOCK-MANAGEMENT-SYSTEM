-- Foundation migration: owner identity, business settings, document sequences, and audit logs.

create extension if not exists pgcrypto;

-- Public sign-up is disabled in Supabase Authentication dashboard settings.
-- This migration does not create a public registration mechanism.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_owner"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "profiles_insert_owner"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "profiles_update_owner"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create table if not exists public.business_settings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  business_name text not null default '',
  logo_url text,
  phone text,
  email text,
  address text,
  invoice_header text,
  invoice_footer text,
  terms_and_conditions text,
  invoice_prefix text not null default 'INV-',
  starting_invoice_number bigint not null default 1,
  show_previous_outstanding boolean not null default true,
  show_optional_reference boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.business_settings enable row level security;

create policy "business_settings_owner_all"
  on public.business_settings for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create table if not exists public.document_sequences (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_type text not null,
  last_number bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, document_type)
);

alter table public.document_sequences enable row level security;

create policy "document_sequences_owner_all"
  on public.document_sequences for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null,
  record_type text not null,
  record_id text,
  reason text,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_owner_created_idx
  on public.audit_logs (owner_id, created_at desc);

alter table public.audit_logs enable row level security;

create policy "audit_logs_select_owner"
  on public.audit_logs for select
  to authenticated
  using (owner_id = auth.uid());

create policy "audit_logs_insert_owner"
  on public.audit_logs for insert
  to authenticated
  with check (owner_id = auth.uid());

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', 'Owner'))
  on conflict (id) do update
  set email = excluded.email,
      updated_at = now();

  insert into public.business_settings (owner_id)
  values (new.id)
  on conflict (owner_id) do nothing;
  return new;
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public;
revoke all on function public.handle_new_auth_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists business_settings_set_updated_at on public.business_settings;
create trigger business_settings_set_updated_at
  before update on public.business_settings
  for each row execute function public.set_updated_at();

drop trigger if exists document_sequences_set_updated_at on public.document_sequences;
create trigger document_sequences_set_updated_at
  before update on public.document_sequences
  for each row execute function public.set_updated_at();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Backfill owner records if the auth account existed before this migration was applied.
insert into public.profiles (id, email, display_name)
select
  users.id,
  users.email,
  coalesce(users.raw_user_meta_data->>'display_name', 'Owner')
from auth.users users
on conflict (id) do update
set email = excluded.email,
    updated_at = now();

insert into public.business_settings (owner_id)
select users.id
from auth.users users
on conflict (owner_id) do nothing;

-- API grants: rely on RLS for ownership checks and never grant access to anon/public.
revoke all on table public.profiles from anon, public;
revoke all on table public.business_settings from anon, public;
revoke all on table public.document_sequences from anon, public;
revoke all on table public.audit_logs from anon, public;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.business_settings to authenticated;
grant select, insert, update, delete on table public.document_sequences to authenticated;
grant select, insert on table public.audit_logs to authenticated;

grant usage, select on sequence public.audit_logs_id_seq to authenticated;
