begin;

do $verify_role_creation_privilege$
declare
  v_helper pg_roles%rowtype;
  v_has_helper boolean;
  v_needs_role_admin boolean;
begin
  select * into v_helper from pg_roles where rolname='mnd_data_mutator';
  v_has_helper := found;
  v_needs_role_admin := not v_has_helper
    or v_helper.rolcanlogin
    or v_helper.rolinherit
    or v_helper.rolsuper
    or v_helper.rolcreatedb
    or v_helper.rolcreaterole
    or v_helper.rolreplication
    or v_helper.rolbypassrls;

  if v_needs_role_admin and not exists (
    select 1 from pg_roles where rolname=current_user and (rolsuper or rolcreaterole)
  ) then
    raise exception 'mnd_data_mutator is absent or not hardened; a Supabase role administrator must provision it as NOLOGIN, NOINHERIT, NOBYPASSRLS, or run this migration with CREATEROLE';
  end if;
end;
$verify_role_creation_privilege$;

do $create_mutator_role$
declare
  v_created boolean := false;
begin
  if not exists (
    select 1 from pg_roles where rolname = 'mnd_data_mutator'
  ) then
    -- Ask PostgreSQL itself for SET-only creator membership (16+).
    -- The bootstrap grant supplies ADMIN; never grant ADMIN back to ourselves.
    if current_setting('server_version_num')::integer >= 160000 then
      perform set_config('createrole_self_grant','set',true);
    end if;
    execute 'create role mnd_data_mutator nologin noinherit nobypassrls';
    v_created := true;
  end if;

  if current_setting('server_version_num')::integer >= 160000 then
    if not v_created
       and not exists (
         select 1
         from pg_auth_members membership
         where membership.roleid = (select oid from pg_roles where rolname = 'mnd_data_mutator')
           and membership.member = (select oid from pg_roles where rolname = current_user)
           and membership.admin_option
       )
       and not exists (
         select 1 from pg_roles where rolname = current_user and rolsuper
       ) then
      raise exception 'pre-existing mnd_data_mutator requires ADMIN OPTION for the current migration role; review membership before retrying';
    end if;

    -- PostgreSQL 16+ creates a bootstrap-granted ADMIN membership automatically.
    -- Do not grant ADMIN back to the creator: that creates a grant cycle (0LP01).
    -- Add only a separate, non-inheriting SET membership when needed.
    if not pg_has_role(current_user, 'mnd_data_mutator', 'SET') then
      raise exception 'Existing helper has no SET membership. Do not self-grant or drop it. Have the managed role administrator repair its membership before continuing.';
    end if;
    if pg_has_role(current_user, 'mnd_data_mutator', 'USAGE')
       and not exists (select 1 from pg_roles where rolname=current_user and rolsuper) then
      raise exception 'migration role must not inherit helper privileges; review its memberships';
    end if;
  elsif not exists (select 1 from pg_auth_members where roleid=(select oid from pg_roles where rolname='mnd_data_mutator') and member=(select oid from pg_roles where rolname=current_user) and admin_option) and exists (
    select 1 from pg_roles
    where rolname = current_user and (rolsuper or rolcreaterole)
  ) then
    execute format(
      'grant mnd_data_mutator to %I with admin option',
      current_user
    );
  end if;
end;
$create_mutator_role$;

do $verify_mutator_membership$
declare
  v_helper_oid oid;
  v_current_oid oid;
  v_unexpected_members text;
  v_has_required_membership_options boolean;
begin
  select oid into v_helper_oid
  from pg_roles where rolname = 'mnd_data_mutator';
  select oid into v_current_oid
  from pg_roles where rolname = current_user;

  select string_agg(member_role.rolname, ', ' order by member_role.rolname)
  into v_unexpected_members
  from pg_auth_members membership
  join pg_roles member_role on member_role.oid = membership.member
  where membership.roleid = v_helper_oid
    and membership.member not in (
      v_current_oid,
      (select oid from pg_roles where rolname = 'anon'),
      (select oid from pg_roles where rolname = 'authenticated')
    );
  if v_unexpected_members is not null then
    raise exception 'mnd_data_mutator has unexpected members: %',
      v_unexpected_members;
  end if;

  if not exists (
    select 1
    from pg_auth_members
    where roleid = v_helper_oid
      and member = v_current_oid
      and admin_option
  ) and not exists (select 1 from pg_roles where rolname=current_user and rolsuper) then
    raise exception 'current role needs ADMIN OPTION membership on mnd_data_mutator for function ownership transfers';
  end if;

  if current_setting('server_version_num')::integer >= 160000 then
    execute
      'select exists (
         select 1
         from pg_auth_members
         where roleid = $1 and member = $2
           and set_option and not inherit_option
       )'
      into strict v_has_required_membership_options
      using v_helper_oid, v_current_oid;
    if not v_has_required_membership_options and not exists (select 1 from pg_roles where rolname=current_user and rolsuper) then
      raise exception 'current role needs SET OPTION and NO INHERIT membership on mnd_data_mutator for function ownership transfers';
    end if;
  end if;
end;
$verify_mutator_membership$;

-- Do not attempt to revoke managed-role memberships here. The following guard rejects any unsafe membership.
do $verify_api_membership$
begin
  if pg_has_role('anon', 'mnd_data_mutator', 'MEMBER')
     or pg_has_role('authenticated', 'mnd_data_mutator', 'MEMBER') then
    raise exception 'anon and authenticated must not inherit or assume mnd_data_mutator';
  end if;
end;
$verify_api_membership$;
do $harden_mutator_role$
begin
  if exists (
    select 1 from pg_roles
    where rolname='mnd_data_mutator'
      and (rolcanlogin or rolinherit or rolsuper or rolcreatedb
        or rolcreaterole or rolreplication or rolbypassrls)
  ) then
    if not exists (
      select 1 from pg_roles where rolname=current_user and (rolsuper or rolcreaterole)
    ) then
      raise exception 'mnd_data_mutator exists but is not hardened; a Supabase role administrator must set NOLOGIN, NOINHERIT and NOBYPASSRLS before retrying';
    end if;
    alter role mnd_data_mutator nologin noinherit nocreatedb nocreaterole noreplication nobypassrls;
  end if;
end;
$harden_mutator_role$;
grant usage on schema public to mnd_data_mutator;
-- Supabase reserves auth-schema grants. postgres has USAGE but no grant option.
-- The private invoker helper mirrors auth.uid()'s verified JWT-claim expression.
create schema if not exists mnd_private;
revoke all on schema mnd_private from public,anon,authenticated;
grant usage on schema mnd_private to mnd_data_mutator;
create or replace function mnd_private.request_uid() returns uuid
language sql stable security invoker set search_path=pg_catalog as $$
 select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
 (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'))::uuid
$$;
revoke all on function mnd_private.request_uid() from public,anon,authenticated;
grant execute on function mnd_private.request_uid() to mnd_data_mutator;

alter default privileges for role postgres
  revoke all privileges on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all privileges on tables from public, anon, authenticated;
alter default privileges for role postgres
  revoke all privileges on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all privileges on sequences from public, anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

alter table public.invoice_entry_links
  drop constraint if exists invoice_entry_links_owner_id_daily_entry_item_id_key;

drop policy if exists "mnd_data_mutator_owner_all" on public.business_settings;
create policy "mnd_data_mutator_owner_all" on public.business_settings
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.document_sequences;
create policy "mnd_data_mutator_owner_all" on public.document_sequences
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_insert" on public.audit_logs;
create policy "mnd_data_mutator_owner_insert" on public.audit_logs
  for insert to mnd_data_mutator
  with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.customers;
create policy "mnd_data_mutator_owner_all" on public.customers
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.brands;
create policy "mnd_data_mutator_owner_all" on public.brands
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.customer_brands;
create policy "mnd_data_mutator_owner_all" on public.customer_brands
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.services;
create policy "mnd_data_mutator_owner_all" on public.services
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.customer_service_rates;
create policy "mnd_data_mutator_owner_all" on public.customer_service_rates
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.stock_lots;
create policy "mnd_data_mutator_owner_all" on public.stock_lots
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.stock_movements;
create policy "mnd_data_mutator_owner_all" on public.stock_movements
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.daily_entries;
create policy "mnd_data_mutator_owner_all" on public.daily_entries
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.daily_entry_items;
create policy "mnd_data_mutator_owner_all" on public.daily_entry_items
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.invoices;
create policy "mnd_data_mutator_owner_all" on public.invoices
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.invoice_items;
create policy "mnd_data_mutator_owner_all" on public.invoice_items
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.invoice_entry_links;
create policy "mnd_data_mutator_owner_all" on public.invoice_entry_links
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());
drop policy if exists "mnd_data_mutator_owner_all" on public.ledger_entries;
create policy "mnd_data_mutator_owner_all" on public.ledger_entries
  for all to mnd_data_mutator
  using (owner_id = mnd_private.request_uid()) with check (owner_id = mnd_private.request_uid());

create or replace function public.create_daily_entry(
  p_entry jsonb,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_customer_id uuid;
  v_brand_id uuid;
  v_stock_lot_id uuid;
  v_entry_id uuid;
  v_item jsonb;
  v_service public.services%rowtype;
  v_quantity numeric(18,4);
  v_rate numeric(18,4);
  v_amount numeric(18,2);
  v_total numeric(18,2) := 0;
  v_customer_rate numeric(18,4);
  v_rate_source text;
  v_requested_rate_source text;
begin
  if v_owner is null then
    raise exception 'authentication required';
  end if;
  if p_entry is null or jsonb_typeof(p_entry) <> 'object' then
    raise exception 'entry details are required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'at least one service row is required';
  end if;

  v_customer_id := nullif(p_entry->>'customer_id', '')::uuid;
  v_brand_id := nullif(p_entry->>'brand_id', '')::uuid;
  v_stock_lot_id := nullif(p_entry->>'stock_lot_id', '')::uuid;
  if v_customer_id is null or v_brand_id is null
     or nullif(p_entry->>'entry_date', '') is null then
    raise exception 'customer, brand, and entry date are required';
  end if;
  if not exists (
    select 1 from public.customers
    where id = v_customer_id and owner_id = v_owner and is_active
  ) then
    raise exception 'customer not found';
  end if;
  if not exists (
    select 1 from public.brands
    where id = v_brand_id and owner_id = v_owner and is_active
  ) then
    raise exception 'brand not found';
  end if;
  if not exists (
    select 1 from public.customer_brands
    where owner_id = v_owner and customer_id = v_customer_id and brand_id = v_brand_id
  ) then
    raise exception 'brand is not associated with customer';
  end if;
  if v_stock_lot_id is not null and not exists (
    select 1 from public.stock_lots
    where id = v_stock_lot_id and owner_id = v_owner
      and customer_id = v_customer_id and brand_id = v_brand_id
  ) then
    raise exception 'stock lot does not match the selected customer and brand';
  end if;

  insert into public.daily_entries(
    owner_id, entry_reference, entry_date, customer_id, brand_id, stock_lot_id,
    style_number, external_lot_number, status, notes
  ) values (
    v_owner,
    'ENT-' || upper(substr(gen_random_uuid()::text, 1, 8)),
    (p_entry->>'entry_date')::date,
    v_customer_id,
    v_brand_id,
    v_stock_lot_id,
    nullif(p_entry->>'style_number', ''),
    nullif(p_entry->>'external_lot_number', ''),
    'Unbilled',
    nullif(p_entry->>'notes', '')
  ) returning id into v_entry_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if nullif(v_item->>'service_id', '') is null then
      raise exception 'service is required';
    end if;
    v_quantity := nullif(v_item->>'quantity', '')::numeric;
    if v_quantity is null or v_quantity = 'NaN'::numeric or v_quantity <= 0 then
      raise exception 'quantity must be positive';
    end if;

    select * into v_service
    from public.services
    where id = (v_item->>'service_id')::uuid
      and owner_id = v_owner and is_active;
    if not found then
      raise exception 'service not found';
    end if;
    if v_service.billing_unit in ('pieces', 'boriyan')
       and v_quantity <> trunc(v_quantity) then
      raise exception 'pieces and boriyan require whole-number quantities';
    end if;

    v_requested_rate_source := coalesce(v_item->>'rate_source', 'default');
    if v_requested_rate_source not in ('customer', 'default', 'override') then
      raise exception 'invalid rate source';
    end if;
    if v_requested_rate_source = 'override' then
      v_rate := nullif(v_item->>'override_rate', '')::numeric;
      if v_rate is null or v_rate = 'NaN'::numeric or v_rate < 0 then
        raise exception 'override rate must be non-negative';
      end if;
      v_rate_source := 'override';
    else
      select rate into v_customer_rate
      from public.customer_service_rates
      where owner_id = v_owner and customer_id = v_customer_id
        and service_id = v_service.id and is_active;
      if found then
        v_rate := v_customer_rate;
        v_rate_source := 'customer';
      else
        v_rate := v_service.default_rate;
        v_rate_source := 'default';
      end if;
    end if;

    v_amount := round(v_quantity * v_rate, 2);
    v_total := v_total + v_amount;
    insert into public.daily_entry_items(
      owner_id, daily_entry_id, service_id, service_name_snapshot,
      billing_unit_snapshot, quantity, rate, amount, rate_source
    ) values (
      v_owner, v_entry_id, v_service.id, v_service.name,
      v_service.billing_unit, v_quantity, v_rate, v_amount, v_rate_source
    );
  end loop;

  update public.daily_entries
  set subtotal = v_total, updated_at = now()
  where id = v_entry_id and owner_id = v_owner;
  return v_entry_id;
end;
$$;

create or replace function public.save_draft_invoice(
  p_invoice jsonb,
  p_items jsonb,
  p_daily_entry_ids uuid[],
  p_duplicate_of uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_customer_id uuid;
  v_brand_id uuid;
  v_stock_lot_id uuid;
  v_invoice_date date;
  v_due_date date;
  v_customer public.customers%rowtype;
  v_brand_name text;
  v_source public.invoices%rowtype;
  v_source_item public.invoice_items%rowtype;
  v_invoice_id uuid;
  v_item jsonb;
  v_service public.services%rowtype;
  v_quantity numeric(18,4);
  v_rate numeric(18,4);
  v_amount numeric(18,2);
  v_customer_rate numeric(18,4);
  v_total numeric(18,2) := 0;
  v_position integer := 0;
  v_rate_source text;
  v_requested_rate_source text;
  v_entry_count bigint;
  v_source_total numeric(18,2);
begin
  if v_owner is null then
    raise exception 'authentication required';
  end if;

  if p_duplicate_of is not null then
    if p_invoice is not null or p_items is not null or p_daily_entry_ids is not null then
      raise exception 'invoice duplication cannot include new invoice data';
    end if;
    select * into v_source
    from public.invoices
    where id = p_duplicate_of and owner_id = v_owner
    for share;
    if not found then
      raise exception 'invoice not found';
    end if;

    insert into public.invoices(
      owner_id, internal_reference, invoice_date, due_date, customer_id, brand_id,
      stock_lot_id, style_number, external_lot_number, customer_name_snapshot,
      customer_company_snapshot, customer_phone_snapshot, customer_address_snapshot,
      brand_name_snapshot, subtotal, grand_total, amount_received, remaining_balance,
      notes, terms_snapshot, lifecycle_status, payment_status
    ) values (
      v_owner,
      'DRF-' || upper(substr(gen_random_uuid()::text, 1, 8)),
      v_source.invoice_date, v_source.due_date, v_source.customer_id, v_source.brand_id,
      v_source.stock_lot_id, v_source.style_number, v_source.external_lot_number,
      v_source.customer_name_snapshot, v_source.customer_company_snapshot,
      v_source.customer_phone_snapshot, v_source.customer_address_snapshot,
      v_source.brand_name_snapshot, v_source.grand_total, v_source.grand_total,
      0, 0, v_source.notes, v_source.terms_snapshot, 'Draft', 'Unpaid'
    ) returning id into v_invoice_id;

    for v_source_item in
      select * from public.invoice_items
      where owner_id = v_owner and invoice_id = p_duplicate_of
      order by position
    loop
      v_position := v_position + 1;
      insert into public.invoice_items(
        owner_id, invoice_id, service_id, service_name_snapshot,
        billing_unit_snapshot, quantity, rate, amount, position
      ) values (
        v_owner, v_invoice_id, v_source_item.service_id,
        v_source_item.service_name_snapshot, v_source_item.billing_unit_snapshot,
        v_source_item.quantity, v_source_item.rate, v_source_item.amount, v_position
      );
    end loop;
    return v_invoice_id;
  end if;

  if p_invoice is null or jsonb_typeof(p_invoice) <> 'object' then
    raise exception 'invoice details are required';
  end if;
  v_customer_id := nullif(p_invoice->>'customer_id', '')::uuid;
  v_brand_id := nullif(p_invoice->>'brand_id', '')::uuid;
  v_stock_lot_id := nullif(p_invoice->>'stock_lot_id', '')::uuid;
  if v_customer_id is null or v_brand_id is null then
    raise exception 'customer and brand are required';
  end if;

  select * into v_customer
  from public.customers
  where id = v_customer_id and owner_id = v_owner;
  if not found then
    raise exception 'customer not found';
  end if;
  select name into v_brand_name
  from public.brands
  where id = v_brand_id and owner_id = v_owner;
  if not found then
    raise exception 'brand not found';
  end if;
  if not exists (
    select 1 from public.customer_brands
    where owner_id = v_owner and customer_id = v_customer_id and brand_id = v_brand_id
  ) then
    raise exception 'brand is not associated with customer';
  end if;
  if v_stock_lot_id is not null and not exists (
    select 1 from public.stock_lots
    where id = v_stock_lot_id and owner_id = v_owner
      and customer_id = v_customer_id and brand_id = v_brand_id
  ) then
    raise exception 'stock lot does not match the selected customer and brand';
  end if;

  v_invoice_date := coalesce(nullif(p_invoice->>'invoice_date', '')::date, current_date);
  v_due_date := nullif(p_invoice->>'due_date', '')::date;
  insert into public.invoices(
    owner_id, internal_reference, invoice_date, due_date, customer_id, brand_id,
    stock_lot_id, style_number, external_lot_number, customer_name_snapshot,
    customer_company_snapshot, customer_phone_snapshot, customer_address_snapshot,
    brand_name_snapshot, subtotal, grand_total, remaining_balance, notes,
    terms_snapshot, lifecycle_status, payment_status
  ) values (
    v_owner,
    'DRF-' || upper(substr(gen_random_uuid()::text, 1, 8)),
    v_invoice_date, v_due_date, v_customer_id, v_brand_id, v_stock_lot_id,
    nullif(p_invoice->>'style_number', ''),
    nullif(p_invoice->>'external_lot_number', ''),
    v_customer.name, v_customer.company_name, v_customer.phone,
    v_customer.address, v_brand_name, 0, 0, 0,
    nullif(p_invoice->>'notes', ''),
    nullif(p_invoice->>'terms_snapshot', ''),
    'Draft', 'Unpaid'
  ) returning id into v_invoice_id;

  if p_daily_entry_ids is not null then
    if cardinality(p_daily_entry_ids) = 0
       or (select count(distinct entry_id)
           from unnest(p_daily_entry_ids) as selected(entry_id))
          <> cardinality(p_daily_entry_ids) then
      raise exception 'select distinct daily entries to consolidate';
    end if;

    perform 1
    from public.daily_entries
    where id = any(p_daily_entry_ids) and owner_id = v_owner
    for update;
    select count(*) into v_entry_count
    from public.daily_entries
    where id = any(p_daily_entry_ids) and owner_id = v_owner
      and status = 'Unbilled' and customer_id = v_customer_id and brand_id = v_brand_id;
    if v_entry_count <> cardinality(p_daily_entry_ids) then
      raise exception 'one or more selected entries are no longer eligible';
    end if;
    if exists (
      select 1
      from public.invoice_entry_links link
      join public.invoices linked_invoice
        on linked_invoice.owner_id = link.owner_id
       and linked_invoice.id = link.invoice_id
      where link.owner_id = v_owner
        and link.daily_entry_id = any(p_daily_entry_ids)
        and linked_invoice.lifecycle_status <> 'Cancelled'
    ) then
      raise exception 'one or more selected entries are linked to an active invoice';
    end if;

    select coalesce(sum(entry.subtotal), 0) into v_source_total
    from public.daily_entries entry
    where entry.owner_id = v_owner and entry.id = any(p_daily_entry_ids);

    select coalesce(sum(grouped.amount), 0) into v_total
    from (
      select sum(item.amount) as amount
      from public.daily_entry_items item
      where item.owner_id = v_owner and item.daily_entry_id = any(p_daily_entry_ids)
      group by item.service_id, item.service_name_snapshot,
        item.billing_unit_snapshot, item.rate
    ) grouped;
    if not exists (
      select 1 from public.daily_entry_items
      where owner_id = v_owner and daily_entry_id = any(p_daily_entry_ids)
    ) then
      raise exception 'selected daily entries have no billable items';
    end if;
    if v_total <> v_source_total then
      raise exception 'daily-entry subtotals do not match their source item amounts';
    end if;

    insert into public.invoice_items(
      owner_id, invoice_id, service_id, service_name_snapshot,
      billing_unit_snapshot, quantity, rate, amount, position
    )
    select
      v_owner, v_invoice_id, grouped.service_id, grouped.service_name_snapshot,
      grouped.billing_unit_snapshot, grouped.quantity, grouped.rate, grouped.amount,
      row_number() over (
        order by grouped.service_name_snapshot, grouped.billing_unit_snapshot,
          grouped.rate, grouped.service_id
      )::integer
    from (
      select
        item.service_id,
        item.service_name_snapshot,
        item.billing_unit_snapshot,
        sum(item.quantity)::numeric(18,4) as quantity,
        item.rate,
        sum(item.amount)::numeric(18,2) as amount
      from public.daily_entry_items item
      where item.owner_id = v_owner and item.daily_entry_id = any(p_daily_entry_ids)
      group by item.service_id, item.service_name_snapshot,
        item.billing_unit_snapshot, item.rate
    ) grouped;

    insert into public.invoice_entry_links(
      owner_id, invoice_id, daily_entry_id, daily_entry_item_id
    )
    select v_owner, v_invoice_id, item.daily_entry_id, item.id
    from public.daily_entry_items item
    where item.owner_id = v_owner and item.daily_entry_id = any(p_daily_entry_ids);
  else
    if p_items is null or jsonb_typeof(p_items) <> 'array'
       or jsonb_array_length(p_items) = 0 then
      raise exception 'at least one invoice service row is required';
    end if;
    for v_item in select value from jsonb_array_elements(p_items)
    loop
      if nullif(v_item->>'service_id', '') is null then
        raise exception 'service is required';
      end if;
      v_quantity := nullif(v_item->>'quantity', '')::numeric;
      if v_quantity is null or v_quantity = 'NaN'::numeric or v_quantity <= 0 then
        raise exception 'quantity must be positive';
      end if;
      select * into v_service
      from public.services
      where id = (v_item->>'service_id')::uuid and owner_id = v_owner;
      if not found then
        raise exception 'service not found';
      end if;
      if v_service.billing_unit in ('pieces', 'boriyan')
         and v_quantity <> trunc(v_quantity) then
        raise exception 'pieces and boriyan require whole-number quantities';
      end if;

      v_requested_rate_source := coalesce(v_item->>'rate_source', 'default');
      if v_requested_rate_source not in ('customer', 'default', 'override') then
        raise exception 'invalid rate source';
      end if;
      if v_requested_rate_source = 'override' then
        v_rate := nullif(v_item->>'override_rate', '')::numeric;
        if v_rate is null or v_rate = 'NaN'::numeric or v_rate < 0 then
          raise exception 'override rate must be non-negative';
        end if;
        v_rate_source := 'override';
      else
        select rate into v_customer_rate
        from public.customer_service_rates
        where owner_id = v_owner and customer_id = v_customer_id
          and service_id = v_service.id and is_active;
        if found then
          v_rate := v_customer_rate;
          v_rate_source := 'customer';
        else
          v_rate := v_service.default_rate;
          v_rate_source := 'default';
        end if;
      end if;

      v_amount := round(v_quantity * v_rate, 2);
      v_total := v_total + v_amount;
      v_position := v_position + 1;
      insert into public.invoice_items(
        owner_id, invoice_id, service_id, service_name_snapshot,
        billing_unit_snapshot, quantity, rate, amount, position
      ) values (
        v_owner, v_invoice_id, v_service.id, v_service.name,
        v_service.billing_unit, v_quantity, v_rate, v_amount, v_position
      );
    end loop;
  end if;

  update public.invoices
  set subtotal = v_total, grand_total = v_total, remaining_balance = 0,
      updated_at = now()
  where id = v_invoice_id and owner_id = v_owner;
  return v_invoice_id;
end;
$$;

create or replace function public.cancel_daily_entry(p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_owner uuid := mnd_private.request_uid();
begin
  if v_owner is null then
    raise exception 'authentication required';
  end if;
  if exists (
    select 1
    from public.invoice_entry_links link
    join public.invoices linked_invoice
      on linked_invoice.owner_id = link.owner_id
     and linked_invoice.id = link.invoice_id
    where link.owner_id = v_owner and link.daily_entry_id = p_entry_id
      and linked_invoice.lifecycle_status <> 'Cancelled'
  ) then
    raise exception 'daily entry is linked to an active invoice and cannot be cancelled';
  end if;
  update public.daily_entries
  set status = 'Cancelled', updated_at = now()
  where id = p_entry_id and owner_id = v_owner and status = 'Unbilled';
  if not found then
    raise exception 'only an unbilled daily entry can be cancelled';
  end if;
end;
$$;

create or replace function public.finalize_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_invoice public.invoices%rowtype;
  v_sequence bigint;
  v_prefix text;
  v_number text;
  v_bad_link integer;
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  select * into v_invoice from public.invoices
    where id = p_invoice_id and owner_id = v_owner for update;
  if not found then raise exception 'invoice not found'; end if;
  if v_invoice.lifecycle_status <> 'Draft' then
    raise exception 'only draft invoices can be finalized';
  end if;

  select count(*) into v_bad_link
  from public.invoice_entry_links link
  join public.daily_entry_items item on item.id = link.daily_entry_item_id
  join public.daily_entries entry on entry.id = link.daily_entry_id
  where link.owner_id = v_owner and link.invoice_id = v_invoice.id
    and (item.owner_id <> v_owner or entry.owner_id <> v_owner
      or entry.status <> 'Unbilled'
      or entry.customer_id <> v_invoice.customer_id
      or entry.brand_id <> v_invoice.brand_id);
  if v_bad_link > 0 then
    raise exception 'one or more daily entries are no longer eligible';
  end if;

  insert into public.document_sequences(owner_id, document_type, last_number)
  values(v_owner, 'invoice', 0)
  on conflict(owner_id, document_type)
  do update set last_number = public.document_sequences.last_number + 1,
    updated_at = now()
  returning last_number into v_sequence;

  select coalesce(invoice_prefix, 'INV-') into v_prefix
  from public.business_settings where owner_id = v_owner;
  v_number := coalesce(v_prefix,'INV-') || lpad(v_sequence::text, 6, '0');

  update public.invoices
  set invoice_number = v_number, lifecycle_status = 'Finalized',
      payment_status = 'Unpaid', amount_received = 0,
      remaining_balance = grand_total, finalized_at = now(), updated_at = now()
  where id = v_invoice.id and owner_id = v_owner
  returning * into v_invoice;

  update public.daily_entries entry
  set status = 'Billed', updated_at = now()
  from public.invoice_entry_links link
  where link.owner_id = v_owner and link.invoice_id = v_invoice.id
    and entry.id = link.daily_entry_id;

  insert into public.ledger_entries(
    owner_id, customer_id, entry_date, reference_type, reference_number,
    description, debit, credit, source_type, source_id, source_reference
  ) values (
    v_owner, v_invoice.customer_id, v_invoice.invoice_date, 'Finalized invoice',
    v_number, 'Finalized invoice ' || v_number, v_invoice.grand_total, 0,
    'invoice', v_invoice.id, 'invoice:' || v_invoice.id::text || ':finalized'
  ) on conflict(owner_id, source_reference) do nothing;

  insert into public.audit_logs(
    owner_id, action_type, record_type, record_id, reason, new_values
  ) values (
    v_owner, 'invoice_finalize', 'invoice', v_invoice.id::text,
    'Invoice finalized', jsonb_build_object('invoice_number', v_number)
  );
  return v_invoice;
end;
$$;

revoke all on table
  public.profiles,
  public.business_settings,
  public.document_sequences,
  public.audit_logs,
  public.customers,
  public.brands,
  public.customer_brands,
  public.services,
  public.customer_service_rates,
  public.stock_lots,
  public.stock_movements,
  public.daily_entries,
  public.daily_entry_items,
  public.invoices,
  public.invoice_items,
  public.invoice_entry_links,
  public.ledger_entries
  from anon, public;
revoke all on table
  public.profiles,
  public.business_settings,
  public.document_sequences,
  public.audit_logs,
  public.customers,
  public.brands,
  public.customer_brands,
  public.services,
  public.customer_service_rates,
  public.stock_lots,
  public.stock_movements,
  public.daily_entries,
  public.daily_entry_items,
  public.invoices,
  public.invoice_items,
  public.invoice_entry_links,
  public.ledger_entries
  from mnd_data_mutator;

revoke truncate, delete, references, trigger on table
  public.profiles,
  public.business_settings,
  public.document_sequences,
  public.audit_logs,
  public.customers,
  public.brands,
  public.customer_brands,
  public.services,
  public.customer_service_rates,
  public.stock_lots,
  public.stock_movements,
  public.daily_entries,
  public.daily_entry_items,
  public.invoices,
  public.invoice_items,
  public.invoice_entry_links,
  public.ledger_entries
  from anon, authenticated, public;

revoke insert, update on table
  public.audit_logs,
  public.document_sequences,
  public.stock_lots,
  public.stock_movements,
  public.daily_entries,
  public.daily_entry_items,
  public.invoices,
  public.invoice_items,
  public.invoice_entry_links,
  public.ledger_entries
  from authenticated;
revoke select on table public.document_sequences from authenticated;

grant select on table
  public.audit_logs,
  public.stock_lots,
  public.stock_movements,
  public.daily_entries,
  public.daily_entry_items,
  public.invoices,
  public.invoice_items,
  public.invoice_entry_links,
  public.ledger_entries
  to authenticated;

grant select on table
  public.business_settings,
  public.document_sequences,
  public.customers,
  public.brands,
  public.customer_brands,
  public.services,
  public.customer_service_rates,
  public.stock_lots,
  public.stock_movements,
  public.daily_entries,
  public.daily_entry_items,
  public.invoices,
  public.invoice_items,
  public.invoice_entry_links,
  public.ledger_entries
  to mnd_data_mutator;

grant insert, update on table
  public.document_sequences,
  public.stock_lots,
  public.daily_entries,
  public.invoices
  to mnd_data_mutator;
grant insert on table
  public.audit_logs,
  public.stock_movements,
  public.daily_entry_items,
  public.invoice_items,
  public.invoice_entry_links,
  public.ledger_entries
  to mnd_data_mutator;
revoke all on sequence public.audit_logs_id_seq from anon, authenticated, public;
grant usage, select on sequence public.audit_logs_id_seq to mnd_data_mutator;

grant insert, update on table
  public.customers,
  public.brands,
  public.customer_brands,
  public.services,
  public.customer_service_rates,
  public.business_settings
  to authenticated;
grant select, insert, update on table public.profiles to authenticated;

revoke all on function public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text) from public, anon, authenticated;
revoke all on function public.record_stock_usage(uuid,date,integer,text,text) from public, anon, authenticated;
revoke all on function public.finalize_invoice(uuid) from public, anon, authenticated;
revoke all on function public.cancel_invoice(uuid,text) from public, anon, authenticated;
revoke all on function public.create_daily_entry(jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.save_draft_invoice(jsonb,jsonb,uuid[],uuid) from public, anon, authenticated;
revoke all on function public.cancel_daily_entry(uuid) from public, anon, authenticated;

-- Grant RPC access before transferring ownership: the migration role does not inherit the helper.
grant execute on function public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text) to authenticated;
grant execute on function public.record_stock_usage(uuid,date,integer,text,text) to authenticated;
grant execute on function public.finalize_invoice(uuid) to authenticated;
grant execute on function public.cancel_invoice(uuid,text) to authenticated;
grant execute on function public.create_daily_entry(jsonb,jsonb) to authenticated;
grant execute on function public.save_draft_invoice(jsonb,jsonb,uuid[],uuid) to authenticated;
grant execute on function public.cancel_daily_entry(uuid) to authenticated;

-- Rewrite baseline definer candidates while the migration role still owns them.
do $rewrite_baseline_uid$
declare f text;
begin
  foreach f in array array[
    'public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text)',
    'public.record_stock_usage(uuid,date,integer,text,text)',
    'public.cancel_invoice(uuid,text)'
  ] loop
    execute replace(pg_get_functiondef(to_regprocedure(f)), 'auth.uid()', 'mnd_private.request_uid()');
  end loop;
end;
$rewrite_baseline_uid$;
revoke all on function public.handle_new_auth_user() from public,anon,authenticated;

grant create on schema public to mnd_data_mutator;

alter function public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text) security definer;
alter function public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text) set search_path to pg_catalog;
alter function public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text) owner to mnd_data_mutator;
alter function public.record_stock_usage(uuid,date,integer,text,text) security definer;
alter function public.record_stock_usage(uuid,date,integer,text,text) set search_path to pg_catalog;
alter function public.record_stock_usage(uuid,date,integer,text,text) owner to mnd_data_mutator;
alter function public.finalize_invoice(uuid) security definer;
alter function public.finalize_invoice(uuid) set search_path to pg_catalog;
alter function public.finalize_invoice(uuid) owner to mnd_data_mutator;
alter function public.cancel_invoice(uuid,text) security definer;
alter function public.cancel_invoice(uuid,text) set search_path to pg_catalog;
alter function public.cancel_invoice(uuid,text) owner to mnd_data_mutator;
alter function public.create_daily_entry(jsonb,jsonb) owner to mnd_data_mutator;
alter function public.save_draft_invoice(jsonb,jsonb,uuid[],uuid) owner to mnd_data_mutator;
alter function public.cancel_daily_entry(uuid) owner to mnd_data_mutator;
revoke create on schema public from mnd_data_mutator;

do $verify_privileges$
declare
  v_role text;
  v_table text;
  v_privilege text;
  v_function text;
begin
  if exists (
    select 1
    from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relname in (
        'profiles', 'business_settings', 'document_sequences', 'audit_logs',
        'customers', 'brands', 'customer_brands', 'services',
        'customer_service_rates', 'stock_lots', 'stock_movements',
        'daily_entries', 'daily_entry_items', 'invoices', 'invoice_items',
        'invoice_entry_links', 'ledger_entries'
      )
      and not c.relrowsecurity
  ) then
    raise exception 'RLS must remain enabled on every business table';
  end if;

  if (
    select count(*)
    from pg_policies
    where schemaname = 'public'
      and roles @> array['mnd_data_mutator']::name[]
  ) <> 16 then
    raise exception 'owner-scoped mnd_data_mutator policies are incomplete';
  end if;

  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_table in array array[
      'profiles', 'business_settings', 'document_sequences', 'audit_logs',
      'customers', 'brands', 'customer_brands', 'services',
      'customer_service_rates', 'stock_lots', 'stock_movements',
      'daily_entries', 'daily_entry_items', 'invoices', 'invoice_items',
      'invoice_entry_links', 'ledger_entries'
    ] loop
      foreach v_privilege in array array[
        'TRUNCATE', 'DELETE', 'REFERENCES', 'TRIGGER'
      ] loop
        if has_table_privilege(v_role, format('public.%I', v_table), v_privilege) then
          raise exception 'Unexpected effective % privilege remains for role % on %',
            v_privilege, v_role, v_table;
        end if;
      end loop;
    end loop;
  end loop;

  foreach v_table in array array[
    'profiles', 'business_settings', 'document_sequences', 'audit_logs',
    'customers', 'brands', 'customer_brands', 'services',
    'customer_service_rates', 'stock_lots', 'stock_movements',
    'daily_entries', 'daily_entry_items', 'invoices', 'invoice_items',
    'invoice_entry_links', 'ledger_entries'
  ] loop
    foreach v_privilege in array array[
      'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
      'REFERENCES', 'TRIGGER'
    ] loop
      if has_table_privilege('anon', format('public.%I', v_table), v_privilege) then
        raise exception 'Unexpected effective % privilege remains for anon on %',
          v_privilege, v_table;
      end if;
    end loop;
  end loop;

  if exists (
    select 1
    from pg_default_acl d
    join pg_roles creator on creator.oid = d.defaclrole
    cross join lateral aclexplode(d.defaclacl) acl
    where (
        d.defaclnamespace = 0
        or d.defaclnamespace = 'public'::regnamespace
      )
      and d.defaclobjtype in ('r', 'S', 'f')
      and creator.rolname = 'postgres'
      and (
        acl.grantee in (
          (select oid from pg_roles where rolname = 'anon'),
          (select oid from pg_roles where rolname = 'authenticated')
        )
        or acl.grantee = 0
      )
  ) then
    raise exception 'API roles or PUBLIC retain unsafe postgres public-schema default privileges';
  end if;

  -- Supabase reserves supabase_admin default ACLs. They apply only to objects
  -- created by that managed role, not objects created by postgres migrations.
  -- Keep application tables owned by the project migration role; harden
  -- postgres defaults above and validate effective grants on these tables.
  if exists (
    select 1
    from pg_class relation
    join pg_roles owner_role on owner_role.oid=relation.relowner
    where relation.relnamespace='public'::regnamespace
      and relation.relname in (
        'profiles','business_settings','document_sequences','audit_logs',
        'customers','brands','customer_brands','services','customer_service_rates',
        'stock_lots','stock_movements','daily_entries','daily_entry_items',
        'invoices','invoice_items','invoice_entry_links','ledger_entries',
        'audit_logs_id_seq'
      )
      and owner_role.rolname='supabase_admin'
  ) then
    raise exception 'application business tables must not be owned by the managed supabase_admin role';
  end if;

  foreach v_function in array array[
    'public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text)',
    'public.record_stock_usage(uuid,date,integer,text,text)',
    'public.finalize_invoice(uuid)',
    'public.cancel_invoice(uuid,text)',
    'public.create_daily_entry(jsonb,jsonb)',
    'public.save_draft_invoice(jsonb,jsonb,uuid[],uuid)',
    'public.cancel_daily_entry(uuid)'
  ] loop
    if has_function_privilege('anon', v_function, 'EXECUTE') then
      raise exception 'anon must not be able to execute %', v_function;
    end if;
    if not has_function_privilege('authenticated', v_function, 'EXECUTE') then
      raise exception 'authenticated must be able to execute %', v_function;
    end if;
    if not exists (
      select 1
      from pg_proc p
      where p.oid = to_regprocedure(v_function)
        and p.prosecdef
        and pg_get_userbyid(p.proowner) = 'mnd_data_mutator'
    ) then
      raise exception '% must be SECURITY DEFINER and owned by mnd_data_mutator',
        v_function;
    end if;
  end loop;

  foreach v_table in array array[
    'audit_logs', 'document_sequences', 'stock_lots', 'stock_movements',
    'daily_entries', 'daily_entry_items', 'invoices', 'invoice_items',
    'invoice_entry_links', 'ledger_entries'
  ] loop
    foreach v_privilege in array array['INSERT', 'UPDATE'] loop
      if has_table_privilege('authenticated', format('public.%I', v_table), v_privilege) then
        raise exception 'Unexpected effective % privilege remains for authenticated on %',
          v_privilege, v_table;
      end if;
    end loop;
  end loop;

  if exists (
    select 1 from pg_roles
    where rolname = 'mnd_data_mutator'
      and (rolcanlogin or rolsuper or rolcreatedb or rolcreaterole
        or rolreplication or rolbypassrls)
  ) then
    raise exception 'mnd_data_mutator must remain NOLOGIN and NOBYPASSRLS';
  end if;
  if pg_has_role('anon', 'mnd_data_mutator', 'MEMBER')
     or pg_has_role('authenticated', 'mnd_data_mutator', 'MEMBER') then
    raise exception 'anon and authenticated must not inherit or assume mnd_data_mutator';
  end if;
  if exists (
    select 1
    from pg_auth_members
    where roleid = (select oid from pg_roles where rolname = 'mnd_data_mutator')
      and member <> (select oid from pg_roles where rolname = current_user)
  ) then
    raise exception 'mnd_data_mutator must not have members other than the trusted migration role';
  end if;
  if not exists (
    select 1
    from pg_auth_members
    where roleid = (select oid from pg_roles where rolname = 'mnd_data_mutator')
      and member = (select oid from pg_roles where rolname = current_user)
      and admin_option
  ) and not exists (select 1 from pg_roles where rolname=current_user and rolsuper) then
    raise exception 'trusted migration role must retain ADMIN OPTION on mnd_data_mutator';
  end if;
  if exists (
    select 1
    from pg_class c
    where c.relowner = (select oid from pg_roles where rolname = 'mnd_data_mutator')
      and c.relnamespace = 'public'::regnamespace
      and c.relname in (
        'profiles', 'business_settings', 'document_sequences', 'audit_logs',
        'customers', 'brands', 'customer_brands', 'services',
        'customer_service_rates', 'stock_lots', 'stock_movements',
        'daily_entries', 'daily_entry_items', 'invoices', 'invoice_items',
        'invoice_entry_links', 'ledger_entries'
      )
  ) then
    raise exception 'mnd_data_mutator must not own business tables because it relies on RLS';
  end if;
end;
$verify_privileges$;

notify pgrst, 'reload schema';

commit;
