-- Phase 5B: centralized, auditable operating expenses.
-- No invoice, payment, or stock balances are changed by this migration or RPC.
begin;

create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id,name),
  unique(owner_id,id),
  constraint expense_categories_name_not_blank check(btrim(name)<>'')
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  expense_date date not null,
  description text not null,
  amount numeric(18,2) not null,
  payment_method text not null,
  reference text,
  customer_id uuid,
  stock_lot_id uuid,
  status text not null default 'Active',
  idempotency_key text not null,
  reversed_at timestamptz,
  reversal_reason text,
  reversed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id,idempotency_key),
  unique(owner_id,id),
  constraint expenses_owner_category foreign key(owner_id,category_id)
    references public.expense_categories(owner_id,id),
  constraint expenses_owner_customer foreign key(owner_id,customer_id)
    references public.customers(owner_id,id),
  constraint expenses_owner_stock_lot foreign key(owner_id,stock_lot_id)
    references public.stock_lots(owner_id,id),
  constraint expenses_amount_positive check(amount>0),
  constraint expenses_status_valid check(status in ('Active','Reversed')),
  constraint expenses_description_not_blank check(btrim(description)<>''),
  constraint expenses_method_not_blank check(btrim(payment_method)<>'')
);

alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "expense_categories_owner_all" on public.expense_categories;
create policy "expense_categories_owner_all" on public.expense_categories
  for all to authenticated
  using(owner_id=auth.uid()) with check(owner_id=auth.uid());

drop policy if exists "expenses_owner_all" on public.expenses;
create policy "expenses_owner_all" on public.expenses
  for all to authenticated
  using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "expense_categories_mutator_owner_all" on public.expense_categories;
create policy "expense_categories_mutator_owner_all" on public.expense_categories
  for all to mnd_data_mutator
  using(owner_id=mnd_private.request_uid()) with check(owner_id=mnd_private.request_uid());
drop policy if exists "expenses_mutator_owner_all" on public.expenses;
create policy "expenses_mutator_owner_all" on public.expenses
  for all to mnd_data_mutator
  using(owner_id=mnd_private.request_uid()) with check(owner_id=mnd_private.request_uid());

create index if not exists expense_categories_owner_active_idx
  on public.expense_categories(owner_id,is_active,name);
create index if not exists expenses_owner_date_idx
  on public.expenses(owner_id,expense_date desc);
create index if not exists expenses_owner_category_idx
  on public.expenses(owner_id,category_id,expense_date desc);
create index if not exists expenses_owner_status_idx
  on public.expenses(owner_id,status,expense_date desc);

create or replace function public.save_expense_category(
  p_category_id uuid default null,
  p_name text default null,
  p_is_active boolean default true
)
returns public.expense_categories
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_category public.expense_categories%rowtype;
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_name is null or btrim(p_name)='' then raise exception 'expense category name is required'; end if;

  if p_category_id is null then
    insert into public.expense_categories(owner_id,name,is_active)
    values(v_owner,btrim(p_name),coalesce(p_is_active,true))
    returning * into v_category;
  else
    update public.expense_categories
    set name=btrim(p_name),is_active=coalesce(p_is_active,is_active),updated_at=now()
    where id=p_category_id and owner_id=v_owner
    returning * into v_category;
    if not found then raise exception 'expense category not found'; end if;
  end if;
  return v_category;
end;
$$;

create or replace function public.record_expense(
  p_category_id uuid,
  p_expense_date date,
  p_description text,
  p_amount numeric,
  p_payment_method text,
  p_reference text default null,
  p_customer_id uuid default null,
  p_stock_lot_id uuid default null,
  p_idempotency_key text default null
)
returns public.expenses
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_amount numeric(18,2) := round(coalesce(p_amount,0),2);
  v_key text := coalesce(nullif(btrim(p_idempotency_key),''),
                          'expense:'||gen_random_uuid()::text);
  v_expense public.expenses%rowtype;
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_amount is null or p_amount='NaN'::numeric or p_amount<>round(p_amount,2) or v_amount<=0 then raise exception 'expense amount must be positive'; end if;
  if p_expense_date is null then raise exception 'expense date is required'; end if;
  if p_description is null or btrim(p_description)='' then raise exception 'expense description is required'; end if;
  if p_payment_method is null or btrim(p_payment_method)='' then raise exception 'payment method is required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner::text||':expense:'||v_key,0));

  select * into v_expense
  from public.expenses
  where owner_id=v_owner and idempotency_key=v_key
  for update;
  if found then
    if v_expense.category_id is distinct from p_category_id
       or v_expense.expense_date is distinct from p_expense_date
       or v_expense.description is distinct from btrim(p_description)
       or v_expense.amount is distinct from v_amount
       or v_expense.payment_method is distinct from btrim(p_payment_method)
       or v_expense.reference is distinct from nullif(btrim(p_reference),'')
       or v_expense.customer_id is distinct from p_customer_id
       or v_expense.stock_lot_id is distinct from p_stock_lot_id then
      raise exception 'expense idempotency key was already used for different details';
    end if;
    return v_expense;
  end if;

  if not exists (
    select 1 from public.expense_categories
    where id=p_category_id and owner_id=v_owner and is_active
  ) then raise exception 'expense category not found'; end if;

  if p_customer_id is not null and not exists (
    select 1 from public.customers
    where id=p_customer_id and owner_id=v_owner
  ) then raise exception 'customer not found'; end if;

  if p_stock_lot_id is not null and not exists (
    select 1 from public.stock_lots
    where id=p_stock_lot_id and owner_id=v_owner
  ) then raise exception 'stock lot not found'; end if;

  insert into public.expenses(
    owner_id,category_id,expense_date,description,amount,payment_method,reference,
    customer_id,stock_lot_id,status,idempotency_key
  ) values(
    v_owner,p_category_id,p_expense_date,btrim(p_description),v_amount,btrim(p_payment_method),
    nullif(btrim(p_reference),''),p_customer_id,p_stock_lot_id,'Active',v_key
  ) returning * into v_expense;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,new_values)
  values(v_owner,'expense_record','expense',v_expense.id::text,null,
    jsonb_build_object('amount',v_amount,'category_id',p_category_id,'payment_method',p_payment_method));

  return v_expense;
end;
$$;

create or replace function public.reverse_expense(
  p_expense_id uuid,
  p_reason text
)
returns public.expenses
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_expense public.expenses%rowtype;
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_reason is null or btrim(p_reason)='' then raise exception 'reversal reason is required'; end if;

  select * into v_expense
  from public.expenses
  where id=p_expense_id and owner_id=v_owner
  for update;
  if not found then raise exception 'expense not found'; end if;
  if v_expense.status='Reversed' then return v_expense; end if;

  update public.expenses
  set status='Reversed',reversed_at=now(),reversal_reason=btrim(p_reason),reversed_by=v_owner,updated_at=now()
  where id=p_expense_id and owner_id=v_owner
  returning * into v_expense;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,previous_values,new_values)
  values(v_owner,'expense_reverse','expense',v_expense.id::text,btrim(p_reason),
    jsonb_build_object('status','Active','amount',v_expense.amount),
    jsonb_build_object('status','Reversed','amount',v_expense.amount));

  return v_expense;
end;
$$;

revoke all on table public.expense_categories,public.expenses from anon,authenticated,public,mnd_data_mutator;
grant select on table public.expense_categories,public.expenses to authenticated;
grant select,insert,update on table public.expense_categories,public.expenses to mnd_data_mutator;

revoke all on function public.save_expense_category(uuid,text,boolean),
  public.record_expense(uuid,date,text,numeric,text,text,uuid,uuid,text),
  public.reverse_expense(uuid,text) from public,anon,authenticated;
-- Grant RPC access before transferring ownership: the migration role does not inherit the helper.
grant execute on function public.save_expense_category(uuid,text,boolean),
  public.record_expense(uuid,date,text,numeric,text,text,uuid,uuid,text),
  public.reverse_expense(uuid,text) to authenticated;

grant create on schema public to mnd_data_mutator;
alter function public.save_expense_category(uuid,text,boolean) set search_path to pg_catalog;
alter function public.save_expense_category(uuid,text,boolean) owner to mnd_data_mutator;
alter function public.record_expense(uuid,date,text,numeric,text,text,uuid,uuid,text) set search_path to pg_catalog;
alter function public.record_expense(uuid,date,text,numeric,text,text,uuid,uuid,text) owner to mnd_data_mutator;
alter function public.reverse_expense(uuid,text) set search_path to pg_catalog;
alter function public.reverse_expense(uuid,text) owner to mnd_data_mutator;

revoke create on schema public from mnd_data_mutator;

commit;
