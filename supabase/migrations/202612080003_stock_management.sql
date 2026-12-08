-- Phase 3: boriyan stock lots and atomic historical movements.

create table if not exists public.stock_lots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lot_code text not null,
  receiving_reference text not null,
  customer_id uuid not null,
  brand_id uuid not null,
  receiving_date date not null,
  external_lot_number text,
  style_number text,
  clothing_description text,
  received_quantity integer not null,
  used_quantity integer not null default 0,
  status text not null default 'Available',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, lot_code),
  unique(owner_id, receiving_reference),
  unique(owner_id, id),
  constraint stock_lots_positive_received check (received_quantity > 0),
  constraint stock_lots_nonnegative_used check (used_quantity >= 0),
  constraint stock_lots_used_not_exceed_received check (used_quantity <= received_quantity),
  constraint stock_lots_status_valid check (status in ('Available','Partially Used','Fully Used','Cancelled')),
  constraint stock_lots_owner_customer foreign key(owner_id, customer_id)
    references public.customers(owner_id, id),
  constraint stock_lots_owner_brand foreign key(owner_id, brand_id)
    references public.brands(owner_id, id)
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  lot_id uuid not null,
  customer_id uuid not null,
  brand_id uuid not null,
  movement_type text not null,
  movement_date date not null,
  quantity integer not null,
  remaining_quantity integer,
  notes text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  unique(owner_id, idempotency_key),
  unique(owner_id, id),
  constraint stock_movements_type_valid check (movement_type in ('Receive','Usage','Adjustment','Reversal','Cancellation')),
  constraint stock_movements_quantity_positive check (quantity > 0),
  constraint stock_movements_owner_lot foreign key(owner_id, lot_id)
    references public.stock_lots(owner_id, id),
  constraint stock_movements_owner_customer foreign key(owner_id, customer_id)
    references public.customers(owner_id, id),
  constraint stock_movements_owner_brand foreign key(owner_id, brand_id)
    references public.brands(owner_id, id)
);

alter table public.stock_lots enable row level security;
alter table public.stock_movements enable row level security;

create policy "stock_lots_owner_all" on public.stock_lots for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "stock_movements_owner_all" on public.stock_movements for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create index if not exists stock_lots_owner_customer_idx on public.stock_lots(owner_id, customer_id);
create index if not exists stock_lots_owner_brand_idx on public.stock_lots(owner_id, brand_id);
create index if not exists stock_lots_owner_date_idx on public.stock_lots(owner_id, receiving_date desc);
create index if not exists stock_movements_owner_lot_date_idx on public.stock_movements(owner_id, lot_id, movement_date desc);
create index if not exists stock_movements_owner_customer_date_idx on public.stock_movements(owner_id, customer_id, movement_date desc);

create or replace function public.receive_stock(
  p_customer_id uuid,
  p_brand_id uuid,
  p_receiving_date date,
  p_received_quantity integer,
  p_external_lot_number text default null,
  p_style_number text default null,
  p_clothing_description text default null,
  p_notes text default null,
  p_idempotency_key text default null
)
returns public.stock_lots
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_lot public.stock_lots%rowtype;
  v_sequence bigint;
  v_lot_code text;
  v_receiving_reference text;
begin
  if v_owner is null then
    raise exception 'authentication required';
  end if;
  if p_received_quantity is null or p_received_quantity <= 0 then
    raise exception 'received quantity must be a positive whole number';
  end if;

  if p_idempotency_key is not null then
    select lot.* into v_lot
    from public.stock_lots lot
    join public.stock_movements movement on movement.lot_id = lot.id
      and movement.owner_id = v_owner
      and movement.idempotency_key = p_idempotency_key
    where lot.owner_id = v_owner
    limit 1;
    if found then
      return v_lot;
    end if;
  end if;

  if not exists (
    select 1 from public.customers
    where id = p_customer_id and owner_id = v_owner and is_active
  ) then
    raise exception 'customer not found';
  end if;
  if not exists (
    select 1 from public.brands
    where id = p_brand_id and owner_id = v_owner and is_active
  ) then
    raise exception 'brand not found';
  end if;
  if not exists (
    select 1 from public.customer_brands
    where owner_id = v_owner and customer_id = p_customer_id and brand_id = p_brand_id
  ) then
    raise exception 'brand is not associated with customer';
  end if;

  insert into public.document_sequences(owner_id, document_type, last_number)
  values(v_owner, 'stock_lot', 0)
  on conflict(owner_id, document_type)
  do update set last_number = public.document_sequences.last_number + 1,
    updated_at = now()
  returning last_number into v_sequence;

  v_lot_code := 'LOT-' || lpad(v_sequence::text, 6, '0');
  v_receiving_reference := 'RCV-' || lpad(v_sequence::text, 6, '0');

  insert into public.stock_lots(
    owner_id, lot_code, receiving_reference, customer_id, brand_id,
    receiving_date, external_lot_number, style_number,
    clothing_description, received_quantity, used_quantity, status, notes
  ) values (
    v_owner, v_lot_code, v_receiving_reference, p_customer_id, p_brand_id,
    p_receiving_date, p_external_lot_number, p_style_number,
    p_clothing_description, p_received_quantity, 0, 'Available', p_notes
  ) returning * into v_lot;

  insert into public.stock_movements(
    owner_id, lot_id, customer_id, brand_id, movement_type,
    movement_date, quantity, remaining_quantity, notes, idempotency_key
  ) values (
    v_owner, v_lot.id, v_lot.customer_id, v_lot.brand_id, 'Receive',
    p_receiving_date, p_received_quantity, p_received_quantity,
    p_notes, p_idempotency_key
  );

  insert into public.audit_logs(owner_id, action_type, record_type, record_id, new_values)
  values (v_owner, 'stock_receive', 'stock_lot', v_lot.id::text,
    jsonb_build_object('lot_code', v_lot.lot_code,
      'received_quantity', p_received_quantity));

  return v_lot;
end;
$$;

revoke all on function public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text) from public;
grant execute on function public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text) to authenticated;

create or replace function public.record_stock_usage(
  p_lot_id uuid,
  p_usage_date date,
  p_quantity integer,
  p_notes text default null,
  p_idempotency_key text default null
)
returns public.stock_lots
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_lot public.stock_lots%rowtype;
begin
  if v_owner is null then
    raise exception 'authentication required';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'usage quantity must be a positive whole number';
  end if;

  if p_idempotency_key is not null then
    select lot.* into v_lot
    from public.stock_lots lot
    join public.stock_movements movement on movement.lot_id = lot.id
      and movement.owner_id = v_owner
      and movement.idempotency_key = p_idempotency_key
    where lot.owner_id = v_owner
      and lot.id = p_lot_id;
    if found then
      return v_lot;
    end if;
  end if;

  select * into v_lot
  from public.stock_lots
  where id = p_lot_id and owner_id = v_owner
  for update;

  if not found then
    raise exception 'stock lot not found';
  end if;
  if v_lot.status = 'Cancelled' then
    raise exception 'cannot use a cancelled stock lot';
  end if;
  if v_lot.used_quantity + p_quantity > v_lot.received_quantity then
    raise exception 'usage quantity exceeds available stock';
  end if;

  update public.stock_lots
  set used_quantity = used_quantity + p_quantity,
      status = case
        when used_quantity + p_quantity >= received_quantity then 'Fully Used'
        when used_quantity + p_quantity > 0 then 'Partially Used'
        else status
      end,
      updated_at = now()
  where id = v_lot.id and owner_id = v_owner
  returning * into v_lot;

  insert into public.stock_movements(
    owner_id, lot_id, customer_id, brand_id, movement_type,
    movement_date, quantity, remaining_quantity, notes, idempotency_key
  ) values (
    v_owner, v_lot.id, v_lot.customer_id, v_lot.brand_id, 'Usage',
    p_usage_date, p_quantity, v_lot.received_quantity - v_lot.used_quantity,
    p_notes, p_idempotency_key
  );

  insert into public.audit_logs(owner_id, action_type, record_type, record_id, new_values)
  values (v_owner, 'stock_usage', 'stock_lot', v_lot.id::text,
    jsonb_build_object('lot_code', v_lot.lot_code, 'quantity_used', p_quantity,
      'available', v_lot.received_quantity - v_lot.used_quantity));

  return v_lot;
end;
$$;

revoke all on function public.record_stock_usage(uuid,date,integer,text,text) from public;
grant execute on function public.record_stock_usage(uuid,date,integer,text,text) to authenticated;

revoke all on table public.stock_lots, public.stock_movements from anon, public;
grant select, insert, update on table public.stock_lots to authenticated;
grant select, insert on table public.stock_movements to authenticated;
