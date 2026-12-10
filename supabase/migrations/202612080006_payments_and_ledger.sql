-- Phase 5: owner-scoped payments, allocations, customer credits, and reversals.
-- Versioned for a future isolated/staging execution; migration 005 is not replayed here.
begin;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null,
  invoice_id uuid,
  receipt_number text not null,
  payment_date date not null,
  amount numeric(18,2) not null,
  payment_method text not null,
  reference text,
  status text not null default 'Active',
  idempotency_key text not null,
  reversed_at timestamptz,
  reversal_reason text,
  reversed_by uuid,
  created_at timestamptz not null default now(),
  unique(owner_id, receipt_number),
  unique(owner_id, idempotency_key),
  unique(owner_id, id),
  constraint payments_owner_customer foreign key(owner_id, customer_id)
    references public.customers(owner_id,id),
  constraint payments_owner_invoice foreign key(owner_id, invoice_id)
    references public.invoices(owner_id,id),
  constraint payments_amount_positive check(amount > 0),
  constraint payments_status_valid check(status in ('Active','Reversed')),
  constraint payments_method_not_blank check(btrim(payment_method) <> '')
);

create table if not exists public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid not null,
  invoice_id uuid not null,
  amount numeric(18,2) not null,
  created_at timestamptz not null default now(),
  unique(owner_id, id),
  unique(owner_id, payment_id, invoice_id),
  constraint payment_allocations_owner_payment foreign key(owner_id,payment_id)
    references public.payments(owner_id,id) on delete restrict,
  constraint payment_allocations_owner_invoice foreign key(owner_id,invoice_id)
    references public.invoices(owner_id,id) on delete restrict,
  constraint payment_allocations_amount_positive check(amount > 0)
);

create table if not exists public.customer_credits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null,
  balance numeric(18,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique(owner_id, customer_id),
  unique(owner_id, id),
  constraint customer_credits_owner_customer foreign key(owner_id,customer_id)
    references public.customers(owner_id,id),
  constraint customer_credits_balance_nonnegative check(balance >= 0)
);

create table if not exists public.customer_credit_usage (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null,
  invoice_id uuid not null,
  amount numeric(18,2) not null,
  source_type text not null,
  source_id uuid,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique(owner_id, idempotency_key),
  unique(owner_id, id),
  constraint customer_credit_usage_owner_customer foreign key(owner_id,customer_id)
    references public.customers(owner_id,id),
  constraint customer_credit_usage_owner_invoice foreign key(owner_id,invoice_id)
    references public.invoices(owner_id,id),
  constraint customer_credit_usage_amount_positive check(amount > 0),
  constraint customer_credit_usage_source_valid check(source_type in ('Payment','Opening balance','Adjustment'))
);

alter table public.payments enable row level security;
alter table public.payment_allocations enable row level security;
alter table public.customer_credits enable row level security;
alter table public.customer_credit_usage enable row level security;

drop policy if exists "payments_owner_all" on public.payments;
create policy "payments_owner_all" on public.payments for all to authenticated
  using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "payment_allocations_owner_all" on public.payment_allocations;
create policy "payment_allocations_owner_all" on public.payment_allocations for all to authenticated
  using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "customer_credits_owner_all" on public.customer_credits;
create policy "customer_credits_owner_all" on public.customer_credits for all to authenticated
  using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "customer_credit_usage_owner_all" on public.customer_credit_usage;
create policy "customer_credit_usage_owner_all" on public.customer_credit_usage for all to authenticated
  using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "payments_mutator_owner_all" on public.payments;
create policy "payments_mutator_owner_all" on public.payments for all to mnd_data_mutator
  using(owner_id=mnd_private.request_uid()) with check(owner_id=mnd_private.request_uid());
drop policy if exists "payment_allocations_mutator_owner_all" on public.payment_allocations;
create policy "payment_allocations_mutator_owner_all" on public.payment_allocations for all to mnd_data_mutator
  using(owner_id=mnd_private.request_uid()) with check(owner_id=mnd_private.request_uid());
drop policy if exists "customer_credits_mutator_owner_all" on public.customer_credits;
create policy "customer_credits_mutator_owner_all" on public.customer_credits for all to mnd_data_mutator
  using(owner_id=mnd_private.request_uid()) with check(owner_id=mnd_private.request_uid());
drop policy if exists "customer_credit_usage_mutator_owner_all" on public.customer_credit_usage;
create policy "customer_credit_usage_mutator_owner_all" on public.customer_credit_usage for all to mnd_data_mutator
  using(owner_id=mnd_private.request_uid()) with check(owner_id=mnd_private.request_uid());

create index if not exists payments_owner_customer_date_idx
  on public.payments(owner_id,customer_id,payment_date desc);
create index if not exists payments_owner_status_idx
  on public.payments(owner_id,status,payment_date desc);
create index if not exists payment_allocations_owner_invoice_idx
  on public.payment_allocations(owner_id,invoice_id);
create index if not exists customer_credits_owner_customer_idx
  on public.customer_credits(owner_id,customer_id);
create index if not exists customer_credit_usage_owner_customer_idx
  on public.customer_credit_usage(owner_id,customer_id,created_at desc);

create or replace function public.post_customer_opening_balance(
  p_customer_id uuid,
  p_amount numeric,
  p_entry_date date default null
)
returns public.customers
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_customer public.customers%rowtype;
  v_existing_ledger public.ledger_entries%rowtype;
  v_date date := coalesce(p_entry_date,current_date);
  v_amount numeric(18,2) := round(coalesce(p_amount,0),2);
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_amount is null or p_amount='NaN'::numeric or p_amount<>round(p_amount,2) or v_amount < -9999999999999999.99 or v_amount > 9999999999999999.99 then
    raise exception 'opening balance is out of range';
  end if;

  select * into v_customer
  from public.customers
  where id=p_customer_id and owner_id=v_owner
  for update;
  if not found then raise exception 'customer not found'; end if;

  select * into v_existing_ledger
  from public.ledger_entries
  where owner_id=v_owner
    and source_reference='opening_balance:'||p_customer_id::text; -- customer row already locked; ledger rows are immutable
  if found then
    if (v_existing_ledger.debit-v_existing_ledger.credit)<>v_amount
       or v_existing_ledger.entry_date<>v_date
       or v_customer.opening_balance<>v_amount
       or v_customer.opening_balance_date is distinct from v_date then
      raise exception 'opening balance was already posted with different values; use a reviewed adjustment workflow';
    end if;
    return v_customer;
  end if;

  update public.customers
  set opening_balance=v_amount,
      opening_balance_date=v_date,
      updated_at=now()
  where id=p_customer_id and owner_id=v_owner
  returning * into v_customer;

  if v_amount > 0 then
    insert into public.ledger_entries(
      owner_id,customer_id,entry_date,reference_type,reference_number,
      description,debit,credit,source_type,source_id,source_reference
    ) values(
      v_owner,p_customer_id,v_date,'Opening balance',null,
      'Opening customer balance',v_amount,0,'opening_balance',
      p_customer_id,'opening_balance:'||p_customer_id::text
    ) on conflict(owner_id,source_reference) do nothing;
  elsif v_amount < 0 then
    insert into public.ledger_entries(
      owner_id,customer_id,entry_date,reference_type,reference_number,
      description,debit,credit,source_type,source_id,source_reference
    ) values(
      v_owner,p_customer_id,v_date,'Opening balance credit',null,
      'Opening customer credit',0,abs(v_amount),'opening_balance',
      p_customer_id,'opening_balance:'||p_customer_id::text
    ) on conflict(owner_id,source_reference) do nothing;
  end if;

  return v_customer;
end;
$$;

create or replace function public.record_customer_payment(
  p_customer_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_payment_method text,
  p_reference text default null,
  p_invoice_id uuid default null,
  p_idempotency_key text default null
)
returns public.payments
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_amount numeric(18,2) := round(coalesce(p_amount,0),2);
  v_payment public.payments%rowtype;
  v_invoice public.invoices%rowtype;
  v_allocated numeric(18,2) := 0;
  v_remaining numeric(18,2);
  v_allocate numeric(18,2);
  v_receipt text;
  v_sequence bigint;
  v_key text := coalesce(nullif(btrim(p_idempotency_key),''),
                          'payment:'||gen_random_uuid()::text);
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_amount is null or p_amount='NaN'::numeric or p_amount<>round(p_amount,2) or v_amount <= 0 then raise exception 'payment amount must be positive'; end if;
  if p_payment_date is null then raise exception 'payment date is required'; end if;
  if p_payment_method is null or btrim(p_payment_method)='' then raise exception 'payment method is required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner::text||':payment:'||v_key,0));

  select * into v_payment
  from public.payments
  where owner_id=v_owner and idempotency_key=v_key
  for update;
  if found then
    if v_payment.customer_id is distinct from p_customer_id
       or v_payment.amount is distinct from v_amount
       or v_payment.payment_date is distinct from p_payment_date
       or v_payment.payment_method is distinct from btrim(p_payment_method)
       or v_payment.reference is distinct from nullif(btrim(p_reference),'')
       or v_payment.invoice_id is distinct from p_invoice_id then
      raise exception 'payment idempotency key was already used for different payment details';
    end if;
    return v_payment;
  end if;

  if not exists (
    select 1 from public.customers
    where id=p_customer_id and owner_id=v_owner and is_active
  ) then raise exception 'customer not found'; end if;

  if p_invoice_id is not null then
    select * into v_invoice
    from public.invoices
    where id=p_invoice_id and owner_id=v_owner
      and customer_id=p_customer_id and lifecycle_status='Finalized'
    for update;
    if not found then raise exception 'invoice not found or not finalized'; end if;
  end if;

  insert into public.document_sequences(owner_id,document_type,last_number)
  values(v_owner,'payment',0)
  on conflict(owner_id,document_type)
  do update set last_number=public.document_sequences.last_number+1,updated_at=now()
  returning last_number into v_sequence;
  v_receipt := 'PAY-'||lpad(v_sequence::text,6,'0');

  insert into public.payments(
    owner_id,customer_id,invoice_id,receipt_number,payment_date,amount,
    payment_method,reference,status,idempotency_key
  ) values(
    v_owner,p_customer_id,p_invoice_id,v_receipt,p_payment_date,v_amount,
    btrim(p_payment_method),nullif(btrim(p_reference),''),'Active',v_key
  ) returning * into v_payment;

  v_remaining := v_amount;

  if p_invoice_id is not null then
    select remaining_balance into v_allocate
    from public.invoices
    where id=p_invoice_id and owner_id=v_owner
    for update;
    v_allocate := least(v_remaining,coalesce(v_allocate,0));
    if v_allocate > 0 then
      insert into public.payment_allocations(owner_id,payment_id,invoice_id,amount)
      values(v_owner,v_payment.id,p_invoice_id,v_allocate);
      v_remaining := v_remaining-v_allocate;
      v_allocated := v_allocated+v_allocate;

      update public.invoices
      set amount_received=amount_received+v_allocate,
          remaining_balance=grand_total-(amount_received+v_allocate),
          payment_status=case
            when grand_total-(amount_received+v_allocate)<=0 then 'Paid'
            when amount_received+v_allocate>0 then 'Partially Paid'
            else 'Unpaid' end,
          updated_at=now()
      where id=p_invoice_id and owner_id=v_owner;
    end if;
  else
    for v_invoice in
      select * from public.invoices
      where owner_id=v_owner and customer_id=p_customer_id
        and lifecycle_status='Finalized' and remaining_balance>0
      order by invoice_date asc,id asc
      for update
    loop
      if v_remaining<=0 then exit; end if;
      v_allocate := least(v_remaining,v_invoice.remaining_balance);
      if v_allocate>0 then
        insert into public.payment_allocations(owner_id,payment_id,invoice_id,amount)
        values(v_owner,v_payment.id,v_invoice.id,v_allocate);
        v_remaining := v_remaining-v_allocate;
        v_allocated := v_allocated+v_allocate;

        update public.invoices
        set amount_received=amount_received+v_allocate,
            remaining_balance=grand_total-(amount_received+v_allocate),
            payment_status=case
              when grand_total-(amount_received+v_allocate)<=0 then 'Paid'
              when amount_received+v_allocate>0 then 'Partially Paid'
              else 'Unpaid' end,
            updated_at=now()
        where id=v_invoice.id and owner_id=v_owner;
      end if;
    end loop;
  end if;

  if v_remaining>0 then
    insert into public.customer_credits(owner_id,customer_id,balance)
    values(v_owner,p_customer_id,v_remaining)
    on conflict(owner_id,customer_id)
    do update set balance=public.customer_credits.balance+excluded.balance,updated_at=now();
  end if;

  insert into public.ledger_entries(
    owner_id,customer_id,entry_date,reference_type,reference_number,
    description,debit,credit,source_type,source_id,source_reference
  ) values(
    v_owner,p_customer_id,p_payment_date,'Customer payment',v_receipt,
    'Payment received '||v_receipt,0,v_amount,'payment',v_payment.id,
    'payment:'||v_payment.id::text||':active'
  ) on conflict(owner_id,source_reference) do nothing;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,new_values)
  values(v_owner,'payment_record','payment',v_payment.id::text,null,
    jsonb_build_object('amount',v_amount,'customer_id',p_customer_id,'invoice_id',p_invoice_id));

  return v_payment;
end;
$$;

create or replace function public.apply_customer_credit(
  p_customer_id uuid,
  p_invoice_id uuid,
  p_amount numeric,
  p_idempotency_key text default null
)
returns public.customer_credit_usage
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_amount numeric(18,2) := round(coalesce(p_amount,0),2);
  v_credit public.customer_credits%rowtype;
  v_invoice public.invoices%rowtype;
  v_usage public.customer_credit_usage%rowtype;
  v_key text := coalesce(nullif(btrim(p_idempotency_key),''),
                          'credit:'||gen_random_uuid()::text);
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_amount is null or p_amount='NaN'::numeric or p_amount<>round(p_amount,2) or v_amount<=0 then raise exception 'credit amount must be positive'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner::text||':credit:'||v_key,0));

  select * into v_usage
  from public.customer_credit_usage
  where owner_id=v_owner and idempotency_key=v_key;
  if found then
    if v_usage.customer_id is distinct from p_customer_id
       or v_usage.invoice_id is distinct from p_invoice_id
       or v_usage.amount is distinct from v_amount then
      raise exception 'credit idempotency key was already used for different details';
    end if;
    return v_usage;
  end if;

  select * into v_credit
  from public.customer_credits
  where owner_id=v_owner and customer_id=p_customer_id
  for update;
  if not found or v_credit.balance<v_amount then
    raise exception 'insufficient customer credit';
  end if;

  select * into v_invoice
  from public.invoices
  where id=p_invoice_id and owner_id=v_owner
    and customer_id=p_customer_id and lifecycle_status='Finalized'
  for update;
  if not found or v_invoice.remaining_balance<v_amount then
    raise exception 'invoice not found or credit exceeds remaining balance';
  end if;

  update public.customer_credits
  set balance=balance-v_amount,updated_at=now()
  where owner_id=v_owner and customer_id=p_customer_id;

  update public.invoices
  set amount_received=amount_received+v_amount,
      remaining_balance=grand_total-(amount_received+v_amount),
      payment_status=case
        when grand_total-(amount_received+v_amount)<=0 then 'Paid'
        when amount_received+v_amount>0 then 'Partially Paid'
        else 'Unpaid' end,
      updated_at=now()
  where id=p_invoice_id and owner_id=v_owner
  returning * into v_invoice;

  insert into public.customer_credit_usage(
    owner_id,customer_id,invoice_id,amount,source_type,source_id,idempotency_key
  ) values(v_owner,p_customer_id,p_invoice_id,v_amount,'Adjustment',null,v_key)
  returning * into v_usage;

  insert into public.ledger_entries(
    owner_id,customer_id,entry_date,reference_type,reference_number,
    description,debit,credit,source_type,source_id,source_reference
  ) values(
    v_owner,p_customer_id,current_date,'Customer credit','',
    'Customer credit applied: '||v_amount::text,0,0,'credit_usage',v_usage.id,
    'credit_usage:'||v_usage.id::text
  ) on conflict(owner_id,source_reference) do nothing;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,new_values)
  values(v_owner,'credit_apply','invoice',p_invoice_id::text,null,
    jsonb_build_object('amount',v_amount,'customer_id',p_customer_id));

  return v_usage;
end;
$$;

create or replace function public.reverse_customer_payment(
  p_payment_id uuid,
  p_reason text
)
returns public.payments
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_payment public.payments%rowtype;
  v_allocation record;
  v_unallocated numeric(18,2);
  v_credit numeric(18,2);
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_reason is null or btrim(p_reason)='' then raise exception 'reversal reason is required'; end if;
  select * into v_payment
  from public.payments
  where id=p_payment_id and owner_id=v_owner
  for update;
  if not found then raise exception 'payment not found'; end if;
  if v_payment.status='Reversed' then return v_payment; end if;

  select coalesce(sum(amount),0) into v_unallocated
  from public.payment_allocations
  where owner_id=v_owner and payment_id=p_payment_id;
  v_unallocated := v_payment.amount-v_unallocated;

  if v_unallocated>0 then
    select coalesce(balance,0) into v_credit
    from public.customer_credits
    where owner_id=v_owner and customer_id=v_payment.customer_id
    for update;
    if not found or v_credit<v_unallocated then
      raise exception 'payment reversal blocked: customer credit is no longer available';
    end if;
    update public.customer_credits
    set balance=balance-v_unallocated,updated_at=now()
    where owner_id=v_owner and customer_id=v_payment.customer_id;
  end if;

  for v_allocation in
    select * from public.payment_allocations
    where owner_id=v_owner and payment_id=p_payment_id
    -- payment row already locked; allocation rows are immutable
  loop
    update public.invoices
    set amount_received=greatest(amount_received-v_allocation.amount,0),
        remaining_balance=grand_total-greatest(amount_received-v_allocation.amount,0),
        payment_status=case
          when grand_total-greatest(amount_received-v_allocation.amount,0)<=0 then 'Paid'
          when greatest(amount_received-v_allocation.amount,0)>0 then 'Partially Paid'
          else 'Unpaid' end,
        updated_at=now()
    where id=v_allocation.invoice_id and owner_id=v_owner;
  end loop;

  update public.payments
  set status='Reversed',reversed_at=now(),reversal_reason=p_reason,reversed_by=v_owner
  where id=p_payment_id and owner_id=v_owner
  returning * into v_payment;

  insert into public.ledger_entries(
    owner_id,customer_id,entry_date,reference_type,reference_number,
    description,debit,credit,source_type,source_id,source_reference
  ) values(
    v_owner,v_payment.customer_id,current_date,'Payment reversal',v_payment.receipt_number,
    'Reversal: '||p_reason,v_payment.amount,0,'payment_reversal',v_payment.id,
    'payment_reversal:'||v_payment.id::text
  ) on conflict(owner_id,source_reference) do nothing;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,new_values)
  values(v_owner,'payment_reverse','payment',v_payment.id::text,p_reason,
    jsonb_build_object('status','Reversed','amount',v_payment.amount));

  return v_payment;
end;
$$;

revoke all on table public.payments,public.payment_allocations,
  public.customer_credits,public.customer_credit_usage
  from anon,authenticated,public,mnd_data_mutator;
grant select on table public.ledger_entries to authenticated;
grant select on table public.payments,public.payment_allocations,
  public.customer_credits,public.customer_credit_usage,public.ledger_entries
  to authenticated;
grant select on table public.payments,public.payment_allocations,
  public.customer_credits,public.customer_credit_usage to mnd_data_mutator;
grant insert,update on table public.payments,public.customer_credits to mnd_data_mutator;
grant insert on table public.payment_allocations,public.customer_credit_usage to mnd_data_mutator;
grant update on table public.customers to mnd_data_mutator;
grant select on table public.ledger_entries to mnd_data_mutator;

revoke all on function public.post_customer_opening_balance(uuid,numeric,date),
  public.record_customer_payment(uuid,numeric,date,text,text,uuid,text),
  public.apply_customer_credit(uuid,uuid,numeric,text),
  public.reverse_customer_payment(uuid,text) from public,anon,authenticated;
-- Grant RPC access before transferring ownership: the migration role does not inherit the helper.
grant execute on function public.post_customer_opening_balance(uuid,numeric,date),
  public.record_customer_payment(uuid,numeric,date,text,text,uuid,text),
  public.apply_customer_credit(uuid,uuid,numeric,text),
  public.reverse_customer_payment(uuid,text) to authenticated;

grant create on schema public to mnd_data_mutator;
alter function public.post_customer_opening_balance(uuid,numeric,date) set search_path to pg_catalog;
alter function public.post_customer_opening_balance(uuid,numeric,date) owner to mnd_data_mutator;
alter function public.record_customer_payment(uuid,numeric,date,text,text,uuid,text) set search_path to pg_catalog;
alter function public.record_customer_payment(uuid,numeric,date,text,text,uuid,text) owner to mnd_data_mutator;
alter function public.apply_customer_credit(uuid,uuid,numeric,text) set search_path to pg_catalog;
alter function public.apply_customer_credit(uuid,uuid,numeric,text) owner to mnd_data_mutator;
alter function public.reverse_customer_payment(uuid,text) set search_path to pg_catalog;
alter function public.reverse_customer_payment(uuid,text) owner to mnd_data_mutator;

revoke create on schema public from mnd_data_mutator;

commit;
