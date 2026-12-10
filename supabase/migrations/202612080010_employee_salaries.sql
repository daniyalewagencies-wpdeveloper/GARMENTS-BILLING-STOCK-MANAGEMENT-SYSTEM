-- Monthly salary register. Recording an amount paid creates exactly one ordinary
-- expense record, not a bank transfer. Requires 005 and 007.
begin;
create table if not exists public.employees (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 name text not null check(length(btrim(name)) between 1 and 150),
 phone text,
 designation text,
 joining_date date,
 monthly_salary numeric(18,2) not null check(monthly_salary>=0 and monthly_salary<>'NaN'::numeric),
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 unique(owner_id,id)
);
create table if not exists public.salary_months (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 employee_id uuid not null,
 salary_month date not null check(extract(day from salary_month)=1),
 salary_amount numeric(18,2) not null check(salary_amount>=0 and salary_amount<>'NaN'::numeric),
 deductions numeric(18,2) not null default 0 check(deductions>=0 and deductions<=salary_amount and deductions<>'NaN'::numeric),
 amount_due numeric(18,2) generated always as (salary_amount-deductions) stored,
 notes text,
 created_at timestamptz not null default now(),
 unique(owner_id,id), unique(owner_id,employee_id,salary_month),
 foreign key(owner_id,employee_id) references public.employees(owner_id,id)
);
create table if not exists public.salary_payments (
 id uuid primary key,
 owner_id uuid not null references auth.users(id),
 salary_month_id uuid not null,
 expense_id uuid not null,
 created_at timestamptz not null default now(),
 unique(owner_id,expense_id),
 foreign key(owner_id,salary_month_id) references public.salary_months(owner_id,id),
 foreign key(owner_id,expense_id) references public.expenses(owner_id,id)
);
create index if not exists salary_months_owner_month_idx on public.salary_months(owner_id,salary_month desc);
create index if not exists salary_payments_owner_month_idx on public.salary_payments(owner_id,salary_month_id);

do $$
declare t text;
begin
 foreach t in array array['employees','salary_months','salary_payments'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated,mnd_data_mutator',t);
   execute format('drop policy if exists salary_owner_read on public.%I',t);
   execute format('create policy salary_owner_read on public.%I for select to authenticated using(owner_id=auth.uid())',t);
   execute format('drop policy if exists salary_helper_owner on public.%I',t);
   execute format('create policy salary_helper_owner on public.%I for all to mnd_data_mutator using(owner_id=mnd_private.request_uid()) with check(owner_id=mnd_private.request_uid())',t);
   execute format('grant select on public.%I to authenticated,mnd_data_mutator',t);
 end loop;
end $$;
drop policy if exists employee_owner_insert on public.employees;
create policy employee_owner_insert on public.employees for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists employee_owner_update on public.employees;
create policy employee_owner_update on public.employees for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists salary_month_owner_insert on public.salary_months;
create policy salary_month_owner_insert on public.salary_months for insert to authenticated with check(owner_id=auth.uid());
grant insert(owner_id,name,phone,designation,joining_date,monthly_salary,is_active), update(name,phone,designation,joining_date,monthly_salary,is_active) on public.employees to authenticated;
grant insert(owner_id,employee_id,salary_month,salary_amount,deductions,notes) on public.salary_months to authenticated;
-- UPDATE is needed for SELECT FOR UPDATE on the monthly salary row. No API role can update it.
grant update on public.salary_months to mnd_data_mutator;
grant insert on public.salary_payments to mnd_data_mutator;

-- Use the existing expense register as the single source of actual salary disbursements.
-- The same active expense row feeds dashboard/report totals; reversal restores salary due.
create or replace function public.record_salary_payment(p_id uuid,p_salary_month_id uuid,p_date date,p_amount numeric,p_method text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare
 v_owner uuid := mnd_private.request_uid();
 v_month public.salary_months%rowtype;
 v_existing public.salary_payments%rowtype;
 v_expense public.expenses%rowtype;
 v_employee text;
 v_category uuid;
 v_paid numeric;
 v_key text;
begin
 if v_owner is null then raise exception 'authentication required'; end if;
 if p_id is null or p_date is null or p_amount is null or p_amount='NaN'::numeric or p_amount<=0 or p_amount<>round(p_amount,2) then raise exception 'Enter a positive salary payment with up to two decimals'; end if;
 if p_method is null or p_method not in ('Cash','Bank','JazzCash','EasyPaisa','Cheque','Other') then raise exception 'Invalid payment method'; end if;
 select * into v_month from public.salary_months where owner_id=v_owner and id=p_salary_month_id for update;
 if not found then raise exception 'Salary month not found'; end if;
 select * into v_existing from public.salary_payments where owner_id=v_owner and id=p_id;
 if found then
   select * into v_expense from public.expenses where owner_id=v_owner and id=v_existing.expense_id;
   if not found or v_existing.salary_month_id<>p_salary_month_id or v_expense.amount<>p_amount or v_expense.expense_date<>p_date or v_expense.payment_method<>p_method then raise exception 'Salary payment ID already used for different details'; end if;
   return v_existing.id;
 end if;
 select coalesce(sum(e.amount),0) into v_paid from public.salary_payments sp join public.expenses e on e.owner_id=sp.owner_id and e.id=sp.expense_id where sp.owner_id=v_owner and sp.salary_month_id=v_month.id and e.status='Active';
 if v_paid+p_amount>v_month.amount_due then raise exception 'Payment exceeds remaining salary'; end if;
 select name into v_employee from public.employees where owner_id=v_owner and id=v_month.employee_id;
 if not exists(select 1 from public.expense_categories where owner_id=v_owner and lower(btrim(name))='salary') then
   insert into public.expense_categories(owner_id,name,is_active) values(v_owner,'Salary',true) on conflict(owner_id,name) do nothing;
 end if;
 select id into v_category from public.expense_categories where owner_id=v_owner and lower(btrim(name))='salary' and is_active order by name,id limit 1;
 if v_category is null then raise exception 'Activate the Salary expense category first'; end if;
 v_key := 'salary:'||p_id::text;
 -- Prevent an unrelated expense with a user-supplied reserved key from being linked.
 if exists(select 1 from public.expenses where owner_id=v_owner and idempotency_key=v_key) then raise exception 'Salary expense reference already exists'; end if;
 select * into v_expense from public.record_expense(v_category,p_date,'Salary - '||v_employee||' - '||to_char(v_month.salary_month,'YYYY-MM'),p_amount,p_method,'Salary '||p_id::text,null,null,v_key);
 insert into public.salary_payments(id,owner_id,salary_month_id,expense_id) values(p_id,v_owner,v_month.id,v_expense.id);
 return p_id;
end;
$$;
revoke all on function public.record_salary_payment(uuid,uuid,date,numeric,text) from public,anon,authenticated;
grant execute on function public.record_salary_payment(uuid,uuid,date,numeric,text) to authenticated;
grant create on schema public to mnd_data_mutator;
alter function public.record_salary_payment(uuid,uuid,date,numeric,text) owner to mnd_data_mutator;
revoke create on schema public from mnd_data_mutator;

-- Initial categories only; preserve user-entered categories and their active states.
insert into public.expense_categories(owner_id,name,is_active)
select p.id,c.name,true from public.profiles p cross join (values('Electricity'),('Gas'),('Shop Rent'),('Salary'),('Labour'),('Transportation'),('Packing Material'),('Maintenance'),('Food and Tea'),('Miscellaneous')) c(name)
where not exists(select 1 from public.expense_categories x where x.owner_id=p.id and lower(btrim(x.name))=lower(c.name))
on conflict(owner_id,name) do nothing;
notify pgrst,'reload schema';
commit;
