-- Phase 2: customers, brands, customer-brand associations, services, and customer rates.

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_code text not null,
  name text not null,
  company_name text,
  phone text,
  email text,
  address text,
  opening_balance numeric(18,2) not null default 0,
  opening_balance_date date,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, customer_code),
  unique(owner_id, id),
  constraint customers_name_not_blank check (btrim(name) <> ''),
  constraint customers_opening_balance_finite check (opening_balance is not null)
);

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  brand_code text not null,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, brand_code),
  unique(owner_id, id),
  constraint brands_name_not_blank check (btrim(name) <> '')
);

create table if not exists public.customer_brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null,
  brand_id uuid not null,
  created_at timestamptz not null default now(),
  unique(owner_id, customer_id, brand_id),
  constraint customer_brands_owner_match_customer foreign key(owner_id, customer_id)
    references public.customers(owner_id, id)
    deferrable initially immediate,
  constraint customer_brands_owner_match_brand foreign key(owner_id, brand_id)
    references public.brands(owner_id, id)
    deferrable initially immediate
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  service_code text not null,
  name text not null,
  description text,
  default_rate numeric(18,4) not null,
  billing_unit text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, service_code),
  unique(owner_id, id),
  constraint services_name_not_blank check (btrim(name) <> ''),
  constraint services_default_rate_nonnegative check (default_rate >= 0),
  constraint services_billing_unit_valid check (billing_unit in ('pieces','boriyan','hours','pairs','sets','other'))
);

create table if not exists public.customer_service_rates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null,
  service_id uuid not null,
  rate numeric(18,4) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, customer_id, service_id),
  constraint customer_service_rates_owner_match_customer foreign key(owner_id, customer_id)
    references public.customers(owner_id, id),
  constraint customer_service_rates_owner_match_service foreign key(owner_id, service_id)
    references public.services(owner_id, id),
  constraint customer_service_rates_nonnegative check (rate >= 0)
);

alter table public.customers enable row level security;
alter table public.brands enable row level security;
alter table public.customer_brands enable row level security;
alter table public.services enable row level security;
alter table public.customer_service_rates enable row level security;

create policy "customers_owner_all" on public.customers for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "brands_owner_all" on public.brands for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "customer_brands_owner_all" on public.customer_brands for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "services_owner_all" on public.services for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "customer_service_rates_owner_all" on public.customer_service_rates for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create index if not exists customers_owner_active_name_idx on public.customers(owner_id, is_active, name);
create index if not exists customers_owner_code_idx on public.customers(owner_id, customer_code);
create index if not exists brands_owner_active_name_idx on public.brands(owner_id, is_active, name);
create index if not exists customer_brands_owner_customer_idx on public.customer_brands(owner_id, customer_id);
create index if not exists customer_brands_owner_brand_idx on public.customer_brands(owner_id, brand_id);
create index if not exists services_owner_active_name_idx on public.services(owner_id, is_active, name);
create index if not exists customer_service_rates_owner_customer_idx on public.customer_service_rates(owner_id, customer_id);
create index if not exists customer_service_rates_owner_service_idx on public.customer_service_rates(owner_id, service_id);

revoke all on table public.customers, public.brands, public.customer_brands,
  public.services, public.customer_service_rates from anon, public;
grant select, insert, update, delete on table public.customers, public.brands,
  public.customer_brands, public.services, public.customer_service_rates to authenticated;
