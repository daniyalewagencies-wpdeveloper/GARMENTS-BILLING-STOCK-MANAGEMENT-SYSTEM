-- Calculation-only bill statements. Independent of the optional receivables RPCs.
-- Requires foundation/master data (001-002). No custom role or financial postings.
begin;

-- Exact, immutable validation and calculation; callers cannot supply a total.
create or replace function public.simple_bill_total(p_jobs jsonb)
returns numeric
language plpgsql immutable strict security invoker
set search_path=pg_catalog
as $$
declare j jsonb; r jsonb; q numeric; rate numeric; result numeric := 0;
begin
  if jsonb_typeof(p_jobs) <> 'array' then raise exception 'Jobs must be an array'; end if;
  if jsonb_array_length(p_jobs) not between 1 and 100 then raise exception 'Enter 1 to 100 jobs'; end if;
  for j in select value from jsonb_array_elements(p_jobs) loop
    if jsonb_typeof(j) <> 'object' or jsonb_typeof(j->'title') is distinct from 'string' or coalesce(length(btrim(j->>'title')),0) not between 1 and 200 then
      raise exception 'Each job requires a title';
    end if;
    if j ? 'customerName' and (jsonb_typeof(j->'customerName') is distinct from 'string' or length(j->>'customerName') not between 1 and 200) then raise exception 'Invalid customer name'; end if;
    if j ? 'customerId' and (jsonb_typeof(j->'customerId') is distinct from 'string' or (j->>'customerId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then raise exception 'Invalid customer ID'; end if;
    if jsonb_typeof(j->'rows') is distinct from 'array' then raise exception 'Missing service rows'; end if;
    if jsonb_array_length(j->'rows') not between 1 and 100 then raise exception 'Enter 1 to 100 services per job'; end if;
    for r in select value from jsonb_array_elements(j->'rows') loop
      if jsonb_typeof(r) <> 'object' or jsonb_typeof(r->'service') is distinct from 'string' or coalesce(length(btrim(r->>'service')),0) not between 1 and 200 then
        raise exception 'Service is required';
      end if;
      if jsonb_typeof(r->'quantity') is distinct from 'string' or jsonb_typeof(r->'rate') is distinct from 'string' or coalesce(r->>'quantity','') !~ '^[0-9]{1,14}$' or coalesce(r->>'rate','') !~ '^[0-9]{1,14}(\.[0-9]{1,4})?$' then
        raise exception 'Enter whole pieces and a valid non-negative rate';
      end if;
      q := (r->>'quantity')::numeric; rate := (r->>'rate')::numeric;
      if q <= 0 then raise exception 'Pieces must be positive'; end if;
      result := result + round(q*rate,2);
      if result > 9999999999999999.99 then raise exception 'Bill total exceeds supported range'; end if;
    end loop;
  end loop;
  return result;
end;
$$;
revoke all on function public.simple_bill_total(jsonb) from public,anon,authenticated;
grant execute on function public.simple_bill_total(jsonb) to authenticated;

create table if not exists public.simple_bills (
  id uuid primary key,
  owner_id uuid not null references auth.users(id),
  bill_date date not null,
  business_name text not null default 'Rashid Press' check (length(btrim(business_name)) between 1 and 200),
  jobs jsonb not null,
  total numeric(18,2) generated always as (public.simple_bill_total(jobs)) stored,
  created_at timestamptz not null default now(),
  status text not null default 'Active' check(status in ('Active','Voided')),
  void_reason text,
  voided_at timestamptz,
  constraint simple_bill_void_state check ((status='Active' and void_reason is null and voided_at is null) or (status='Voided' and coalesce(length(btrim(void_reason)),0) between 1 and 500 and voided_at is not null)),
  constraint simple_bill_payload_size check (octet_length(jobs::text)<=524288)
);
alter table public.simple_bills enable row level security;
drop policy if exists simple_bills_read on public.simple_bills;
create policy simple_bills_read on public.simple_bills for select to authenticated using (owner_id=auth.uid());
drop policy if exists simple_bills_insert on public.simple_bills;
create policy simple_bills_insert on public.simple_bills for insert to authenticated with check (owner_id=auth.uid());
drop policy if exists simple_bills_void on public.simple_bills;
create policy simple_bills_void on public.simple_bills for update to authenticated using (owner_id=auth.uid() and status='Active') with check (owner_id=auth.uid() and status='Voided');
revoke all on public.simple_bills from public,anon,authenticated;
grant select on public.simple_bills to authenticated;
grant insert(id,owner_id,bill_date,business_name,jobs) on public.simple_bills to authenticated;
grant update(status,void_reason,voided_at) on public.simple_bills to authenticated;
create index if not exists simple_bills_owner_date_idx on public.simple_bills(owner_id,bill_date desc,created_at desc);

-- Add defaults for the existing owner without overwriting rates or reactivating archived services.
insert into public.services(owner_id,service_code,name,default_rate,billing_unit)
select p.id, 'RP-' || v.code, v.name, 0, 'pieces'
from public.profiles p
cross join (values ('01','Press'),('02','Press one piece packing'),('03','Checking'),('04','Recheck'),('05','Rafoo'),('06','Gun wash'),('07','Full wash'),('08','Press Master packing'),('09','Tally'),('10','Alter'),('11','Packing'),('12','Style')) v(code,name)
where not exists(select 1 from public.services s where s.owner_id=p.id and lower(btrim(s.name))=lower(v.name))
on conflict(owner_id,service_code) do nothing;
-- RLS-bound exact summary for dashboard and exports, independent of API row caps.
create or replace function public.simple_bill_summary(p_from date default null,p_to date default null)
returns table(bill_count bigint,total_amount text)
language sql stable security invoker set search_path=pg_catalog
as $$
 select count(*),coalesce(sum(total),0)::text from public.simple_bills
 where owner_id=auth.uid() and status='Active' and (p_from is null or bill_date>=p_from) and (p_to is null or bill_date<=p_to)
$$;
revoke all on function public.simple_bill_summary(date,date) from public,anon,authenticated;
grant execute on function public.simple_bill_summary(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
