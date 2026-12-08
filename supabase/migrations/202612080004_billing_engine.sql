-- Phase 4: daily entries, invoices, invoice snapshots, duplicate billing, ledger postings.

create table if not exists public.daily_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  entry_reference text not null,
  entry_date date not null,
  customer_id uuid not null,
  brand_id uuid not null,
  stock_lot_id uuid,
  style_number text,
  external_lot_number text,
  status text not null default 'Unbilled',
  notes text,
  subtotal numeric(18,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, entry_reference),
  unique(owner_id, id),
  constraint daily_entries_status_valid check (status in ('Unbilled','Billed','Cancelled')),
  constraint daily_entries_owner_customer foreign key(owner_id, customer_id) references public.customers(owner_id,id),
  constraint daily_entries_owner_brand foreign key(owner_id, brand_id) references public.brands(owner_id,id),
  constraint daily_entries_owner_lot foreign key(owner_id, stock_lot_id) references public.stock_lots(owner_id,id)
);

create table if not exists public.daily_entry_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  daily_entry_id uuid not null,
  service_id uuid,
  service_name_snapshot text not null,
  billing_unit_snapshot text not null,
  quantity numeric(18,4) not null,
  rate numeric(18,4) not null,
  amount numeric(18,2) not null,
  rate_source text not null default 'default',
  created_at timestamptz not null default now(),
  unique(owner_id, id),
  constraint daily_entry_items_owner_entry foreign key(owner_id,daily_entry_id) references public.daily_entries(owner_id,id) on delete cascade,
  constraint daily_entry_items_owner_service foreign key(owner_id,service_id) references public.services(owner_id,id),
  constraint daily_entry_items_quantity_positive check (quantity > 0),
  constraint daily_entry_items_rate_nonnegative check (rate >= 0),
  constraint daily_entry_items_amount_valid check (amount >= 0),
  constraint daily_entry_items_rate_source_valid check (rate_source in ('customer','default','override'))
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  internal_reference text not null,
  invoice_number text,
  invoice_date date not null,
  due_date date,
  customer_id uuid not null,
  brand_id uuid not null,
  stock_lot_id uuid,
  style_number text,
  external_lot_number text,
  customer_name_snapshot text not null,
  customer_company_snapshot text,
  customer_phone_snapshot text,
  customer_address_snapshot text,
  brand_name_snapshot text not null,
  subtotal numeric(18,2) not null default 0,
  grand_total numeric(18,2) not null default 0,
  amount_received numeric(18,2) not null default 0,
  remaining_balance numeric(18,2) not null default 0,
  previous_outstanding numeric(18,2),
  notes text,
  terms_snapshot text,
  lifecycle_status text not null default 'Draft',
  payment_status text not null default 'Unpaid',
  finalized_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  cancelled_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, internal_reference),
  unique(owner_id, invoice_number),
  unique(owner_id, id),
  constraint invoices_lifecycle_valid check (lifecycle_status in ('Draft','Finalized','Cancelled')),
  constraint invoices_payment_status_valid check (payment_status in ('Unpaid','Partially Paid','Paid')),
  constraint invoices_totals_valid check (subtotal >= 0 and grand_total >= 0 and amount_received >= 0 and remaining_balance >= 0),
  constraint invoices_owner_customer foreign key(owner_id, customer_id) references public.customers(owner_id,id),
  constraint invoices_owner_brand foreign key(owner_id, brand_id) references public.brands(owner_id,id),
  constraint invoices_owner_lot foreign key(owner_id, stock_lot_id) references public.stock_lots(owner_id,id)
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null,
  service_id uuid,
  service_name_snapshot text not null,
  billing_unit_snapshot text not null,
  quantity numeric(18,4) not null,
  rate numeric(18,4) not null,
  amount numeric(18,2) not null,
  position integer not null,
  created_at timestamptz not null default now(),
  unique(owner_id, invoice_id, position),
  unique(owner_id, id),
  constraint invoice_items_owner_invoice foreign key(owner_id,invoice_id) references public.invoices(owner_id,id) on delete restrict,
  constraint invoice_items_owner_service foreign key(owner_id,service_id) references public.services(owner_id,id),
  constraint invoice_items_quantity_positive check (quantity > 0),
  constraint invoice_items_rate_nonnegative check (rate >= 0),
  constraint invoice_items_amount_valid check (amount >= 0),
  constraint invoice_items_position_positive check (position > 0)
);

create table if not exists public.invoice_entry_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null,
  daily_entry_id uuid not null,
  daily_entry_item_id uuid not null,
  created_at timestamptz not null default now(),
  unique(owner_id, daily_entry_item_id),
  unique(owner_id, invoice_id, daily_entry_item_id),
  unique(owner_id, id),
  constraint invoice_entry_links_owner_invoice foreign key(owner_id,invoice_id) references public.invoices(owner_id,id) on delete restrict,
  constraint invoice_entry_links_owner_entry foreign key(owner_id,daily_entry_id) references public.daily_entries(owner_id,id),
  constraint invoice_entry_links_owner_item foreign key(owner_id,daily_entry_item_id) references public.daily_entry_items(owner_id,id)
);

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null,
  entry_date date not null,
  reference_type text not null,
  reference_number text,
  description text not null,
  debit numeric(18,2) not null default 0,
  credit numeric(18,2) not null default 0,
  source_type text not null,
  source_id uuid not null,
  source_reference text not null,
  reversal_of uuid,
  created_at timestamptz not null default now(),
  unique(owner_id, source_reference),
  unique(owner_id, id),
  constraint ledger_entries_owner_customer foreign key(owner_id,customer_id) references public.customers(owner_id,id),
  constraint ledger_entries_amount_valid check (debit >= 0 and credit >= 0 and not (debit > 0 and credit > 0))
);

alter table public.daily_entries enable row level security;
alter table public.daily_entry_items enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.invoice_entry_links enable row level security;
alter table public.ledger_entries enable row level security;

create policy "daily_entries_owner_all" on public.daily_entries for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "daily_entry_items_owner_all" on public.daily_entry_items for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "invoices_owner_all" on public.invoices for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "invoice_items_owner_all" on public.invoice_items for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "invoice_entry_links_owner_all" on public.invoice_entry_links for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "ledger_entries_owner_all" on public.ledger_entries for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());

create index if not exists daily_entries_owner_date_idx on public.daily_entries(owner_id,entry_date desc);
create index if not exists daily_entries_owner_customer_brand_idx on public.daily_entries(owner_id,customer_id,brand_id,status);
create index if not exists invoices_owner_number_idx on public.invoices(owner_id,invoice_number);
create index if not exists invoices_owner_customer_date_idx on public.invoices(owner_id,customer_id,invoice_date desc);
create index if not exists invoices_owner_status_idx on public.invoices(owner_id,lifecycle_status,payment_status);
create index if not exists ledger_entries_owner_customer_date_idx on public.ledger_entries(owner_id,customer_id,entry_date desc);

create or replace function public.finalize_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_invoice public.invoices%rowtype;
  v_sequence bigint;
  v_prefix text;
  v_number text;
  v_bad_link integer;
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  select * into v_invoice from public.invoices
    where id=p_invoice_id and owner_id=v_owner for update;
  if not found then raise exception 'invoice not found'; end if;
  if v_invoice.lifecycle_status <> 'Draft' then raise exception 'only draft invoices can be finalized'; end if;

  select count(*) into v_bad_link
  from public.invoice_entry_links link
  join public.daily_entry_items item on item.id=link.daily_entry_item_id
  join public.daily_entries entry on entry.id=link.daily_entry_id
  where link.owner_id=v_owner and link.invoice_id=v_invoice.id
    and (item.owner_id<>v_owner or entry.owner_id<>v_owner
      or entry.status<> 'Unbilled'
      or entry.customer_id<>v_invoice.customer_id
      or entry.brand_id<>v_invoice.brand_id);
  if v_bad_link > 0 then raise exception 'one or more daily entries are no longer eligible'; end if;

  insert into public.document_sequences(owner_id,document_type,last_number)
  values(v_owner,'invoice',0)
  on conflict(owner_id,document_type)
  do update set last_number=public.document_sequences.last_number+1,updated_at=now()
  returning last_number into v_sequence;

  select coalesce(invoice_prefix,'INV-') into v_prefix
  from public.business_settings where owner_id=v_owner;
  v_number := v_prefix || lpad(v_sequence::text,6,'0');

  update public.invoices
  set invoice_number=v_number, lifecycle_status='Finalized', payment_status='Unpaid',
      amount_received=0, remaining_balance=grand_total,
      finalized_at=now(), updated_at=now()
  where id=v_invoice.id and owner_id=v_owner
  returning * into v_invoice;

  update public.daily_entry_items item
  set updated_at=now()
  from public.invoice_entry_links link
  where link.owner_id=v_owner and link.invoice_id=v_invoice.id
    and item.id=link.daily_entry_item_id;

  update public.daily_entries entry
  set status='Billed', updated_at=now()
  from public.invoice_entry_links link
  where link.owner_id=v_owner and link.invoice_id=v_invoice.id
    and entry.id=link.daily_entry_id;

  insert into public.ledger_entries(
    owner_id,customer_id,entry_date,reference_type,reference_number,
    description,debit,credit,source_type,source_id,source_reference
  ) values(
    v_owner,v_invoice.customer_id,v_invoice.invoice_date,'Finalized invoice',v_number,
    'Finalized invoice '||v_number,v_invoice.grand_total,0,
    'invoice',v_invoice.id,'invoice:'||v_invoice.id::text||':finalized'
  ) on conflict(owner_id,source_reference) do nothing;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,new_values)
  values(v_owner,'invoice_finalize','invoice',v_invoice.id::text,
    'Invoice finalized','{"invoice_number":"'||replace(v_number,'"','""')||'"}'::jsonb);

  return v_invoice;
end;
$$;

create or replace function public.cancel_invoice(p_invoice_id uuid,p_reason text)
returns public.invoices
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_invoice public.invoices%rowtype;
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_reason is null or btrim(p_reason)='' then raise exception 'cancellation reason is required'; end if;
  select * into v_invoice from public.invoices
    where id=p_invoice_id and owner_id=v_owner for update;
  if not found then raise exception 'invoice not found'; end if;
  if v_invoice.lifecycle_status <> 'Finalized' then raise exception 'only finalized invoices can be cancelled'; end if;
  if v_invoice.amount_received <> 0 then raise exception 'invoice has allocated payments and cannot be cancelled without payment reversal'; end if;

  update public.invoices
  set lifecycle_status='Cancelled',cancelled_at=now(),cancellation_reason=p_reason,
      cancelled_by=v_owner,remaining_balance=0,updated_at=now()
  where id=v_invoice.id and owner_id=v_owner
  returning * into v_invoice;

  update public.daily_entries entry
  set status='Unbilled',updated_at=now()
  where entry.owner_id=v_owner and entry.id in (
    select link.daily_entry_id from public.invoice_entry_links link
    where link.owner_id=v_owner and link.invoice_id=v_invoice.id
  );

  insert into public.ledger_entries(
    owner_id,customer_id,entry_date,reference_type,reference_number,
    description,debit,credit,source_type,source_id,source_reference
  ) values(
    v_owner,v_invoice.customer_id,current_date,'Invoice reversal',v_invoice.invoice_number,
    'Reversal of cancelled invoice '||coalesce(v_invoice.invoice_number,''),
    0,v_invoice.grand_total,'invoice_reversal',v_invoice.id,
    'invoice:'||v_invoice.id::text||':cancelled'
  ) on conflict(owner_id,source_reference) do nothing;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,previous_values,new_values)
  values(v_owner,'invoice_cancel','invoice',v_invoice.id::text,p_reason,
    jsonb_build_object('lifecycle_status','Finalized'),jsonb_build_object('lifecycle_status','Cancelled'));

  return v_invoice;
end;
$$;

revoke all on table public.daily_entries, public.daily_entry_items, public.invoices,
  public.invoice_items, public.invoice_entry_links, public.ledger_entries from anon, public;
grant select,insert,update on table public.daily_entries,public.daily_entry_items,
  public.invoices,public.invoice_items,public.invoice_entry_links,public.ledger_entries to authenticated;

revoke all on function public.finalize_invoice(uuid),public.cancel_invoice(uuid,text) from public;
grant execute on function public.finalize_invoice(uuid),public.cancel_invoice(uuid,text) to authenticated;
