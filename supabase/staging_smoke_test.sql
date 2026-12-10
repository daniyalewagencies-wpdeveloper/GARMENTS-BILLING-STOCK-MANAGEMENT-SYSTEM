-- ISOLATED STAGING ONLY. Run after all migrations 005-010 commit.
-- Creates temporary test data inside one transaction, then rolls it back.
-- Use two dedicated STAGING Auth users created in the dashboard; never the live owner.
-- This is an administrator-run SQL smoke test, not a browser login test.
begin;
select set_config('mnd.test_owner','00000000-0000-0000-0000-000000000000',true);
select set_config('mnd.other_owner','00000000-0000-0000-0000-000000000000',true);
do $$ begin
 if current_setting('mnd.test_owner')='00000000-0000-0000-0000-000000000000' then raise exception 'Set the staging test owner UUID first'; end if;
 if not exists(select 1 from public.profiles where id=current_setting('mnd.test_owner')::uuid) then raise exception 'Staging test owner profile missing'; end if;
 if current_setting('mnd.other_owner')=current_setting('mnd.test_owner') or not exists(select 1 from public.profiles where id=current_setting('mnd.other_owner')::uuid) then raise exception 'Set a distinct real staging QA owner for isolation tests'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('mnd.test_owner'),true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('mnd.test_owner'),'role','authenticated')::text,true);
set local role authenticated;
do $$
declare
 u uuid:=auth.uid(); c uuid; b uuid; s uuid; l public.stock_lots%rowtype; inv uuid;
 emp uuid; m uuid; advance uuid:=gen_random_uuid(); pay uuid:=gen_random_uuid(); sal_exp uuid; bill uuid:=gen_random_uuid(); v_total numeric; v_before numeric; v_after numeric;
 v_stock_count bigint; v_ledger_count bigint; v_marker text:=gen_random_uuid()::text; v_bad boolean; v_balance numeric; cat uuid; op_exp uuid; entry_id uuid;
 jobs jsonb:='[{"title":"BOYS SHORTS — ASIF MAMU","rows":[{"service":"Packing","quantity":"3331","rate":"20"},{"service":"Checking","quantity":"92","rate":"6"}]},{"title":"SHORTS — JUNAID AKBAR BHAI","rows":[{"service":"Checking","quantity":"6907","rate":"8"}]},{"title":"MHRAN TOWN PANT","rows":[{"service":"Checking","quantity":"4562","rate":"8"},{"service":"Style","quantity":"2660","rate":"10"}]},{"title":"RASHID-MANS PANT","rows":[{"service":"Checking","quantity":"2704","rate":"8"},{"service":"Style","quantity":"1090","rate":"10"}]}]'::jsonb;
begin
 if u is null or u<>current_setting('mnd.test_owner')::uuid then raise exception 'Staging auth context is missing'; end if;
 perform public.update_business_settings('{"business_name":"Rashid Press","printer_paper_size":"80"}'::jsonb);
 if (select printer_paper_size from public.business_settings where owner_id=u)<>'80' then raise exception 'Settings RPC failed'; end if;
 if (select count(*) from public.services where owner_id=u and service_code like 'RP-%')<12 then raise exception 'Default services missing'; end if;
 select count(*) into v_stock_count from public.stock_lots where owner_id=u;
 select count(*) into v_ledger_count from public.ledger_entries where owner_id=u;
 select total_amount::numeric into v_before from public.simple_bill_summary(null,null);
 insert into public.simple_bills(id,owner_id,bill_date,business_name,jobs) values(bill,u,current_date,'Rashid Press',jobs) returning total into v_total;
 if v_total<>218056 then raise exception 'Incorrect Rashid Press total %',v_total; end if;
 if (select count(*) from public.stock_lots where owner_id=u)<>v_stock_count or (select count(*) from public.ledger_entries where owner_id=u)<>v_ledger_count then raise exception 'Quick bill altered stock or ledger'; end if;
 select total_amount::numeric into v_after from public.simple_bill_summary(null,null);
 if v_after-v_before<>218056 then raise exception 'Quick bill summary mismatch'; end if;
 update public.simple_bills set status='Voided',void_reason='Staging smoke test',voided_at=now() where id=bill and owner_id=u;
 select total_amount::numeric into v_after from public.simple_bill_summary(null,null);
 if v_after<>v_before then raise exception 'Voided statement must be excluded'; end if;
 insert into public.customers(owner_id,customer_code,name) values(u,'QA-'||v_marker,'Staging QA customer') returning id into c;
 insert into public.brands(owner_id,brand_code,name) values(u,'QA-'||v_marker,'Staging QA brand') returning id into b;
 insert into public.customer_brands(owner_id,customer_id,brand_id) values(u,c,b);
 insert into public.services(owner_id,service_code,name,default_rate,billing_unit) values(u,'QA-'||v_marker,'Staging QA service',1,'pieces') returning id into s;
 insert into public.customer_service_rates(owner_id,customer_id,service_id,rate) values(u,c,s,2);
 entry_id:=public.create_daily_entry(jsonb_build_object('customer_id',c,'brand_id',b,'entry_date',current_date),jsonb_build_array(jsonb_build_object('service_id',s,'quantity','5','rate_source','customer')));
 if (select subtotal from public.daily_entries where id=entry_id)<>10 then raise exception 'Customer rate calculation failed'; end if;
 select * into l from public.receive_stock(c,b,current_date,10,null,null,null,null,'qa-stock-'||v_marker);
 select * into l from public.record_stock_usage(l.id,current_date,2,null,'qa-use-'||v_marker);
 select * into l from public.record_stock_usage(l.id,current_date,2,null,'qa-use-'||v_marker);
 if l.received_quantity-l.used_quantity<>8 then raise exception 'Stock acceptance failed'; end if;
 v_bad:=false;
 begin perform public.record_stock_usage(l.id,current_date,9,null,'qa-over-'||v_marker); exception when others then if position('exceeds available stock' in sqlerrm)=0 then raise; end if; v_bad:=true; end;
 if not v_bad then raise exception 'Negative stock was not rejected'; end if;
 -- Optional receivables path: still a manual record, not an online transaction.
 inv:=public.save_draft_invoice(jsonb_build_object('customer_id',c,'brand_id',b,'invoice_date',current_date),jsonb_build_array(jsonb_build_object('service_id',s,'quantity','488764','rate_source','override','override_rate','1')),null,null);
 perform public.finalize_invoice(inv);
 perform public.record_customer_payment(c,200000,current_date,'Cash',null,inv,'qa-pay1-'||v_marker);
 perform public.record_customer_payment(c,100000,current_date,'Cash',null,inv,'qa-pay2-'||v_marker);
 select remaining_balance into v_balance from public.invoices where id=inv and owner_id=u;
 if v_balance<>188764 then raise exception 'Payment balance acceptance failed: %',v_balance; end if;
 perform public.record_customer_payment(c,100000,current_date,'Cash',null,inv,'qa-pay2-'||v_marker);
 if (select remaining_balance from public.invoices where id=inv and owner_id=u)<>188764 then raise exception 'Duplicate payment altered balance'; end if;
 if (select coalesce(sum(debit-credit),0) from public.ledger_entries where owner_id=u and customer_id=c)<>188764 then raise exception 'Ledger reconciliation failed'; end if;
 insert into public.employees(owner_id,name,monthly_salary) values(u,'Staging QA employee',30000) returning id into emp;
 insert into public.salary_months(owner_id,employee_id,salary_month,salary_amount,deductions) values(u,emp,date_trunc('month',current_date)::date,30000,0) returning id into m;
 perform public.record_salary_payment(advance,m,current_date,5000,'Cash');
 perform public.record_salary_payment(pay,m,current_date,10000,'Cash');
 perform public.record_salary_payment(pay,m,current_date,10000,'Cash');
 select expense_id into sal_exp from public.salary_payments where owner_id=u and id=pay;
 if (select count(*) from public.salary_payments where owner_id=u and salary_month_id=m)<>2 then raise exception 'Salary payment duplicated'; end if;
 if (select amount from public.expenses where id=sal_exp and owner_id=u)<>10000 then raise exception 'Salary expense mismatch'; end if;
 select sm.amount_due-coalesce(sum(e.amount) filter(where e.status='Active'),0) into v_balance from public.salary_months sm left join public.salary_payments sp on sp.salary_month_id=sm.id and sp.owner_id=sm.owner_id left join public.expenses e on e.id=sp.expense_id and e.owner_id=sp.owner_id where sm.id=m group by sm.id;
 if v_balance<>15000 then raise exception 'Salary balance mismatch: %',v_balance; end if;
 select id into cat from public.save_expense_category(null,'QA-'||v_marker,true);
 select id into op_exp from public.record_expense(cat,current_date,'QA operating expense',1000,'Cash',null,c,l.id,'qa-expense-'||v_marker);
 perform public.record_expense(cat,current_date,'QA operating expense',1000,'Cash',null,c,l.id,'qa-expense-'||v_marker);
 if (select count(*) from public.expenses where owner_id=u and idempotency_key='qa-expense-'||v_marker)<>1 then raise exception 'Expense duplication'; end if;
 v_bad:=false;
 begin perform public.record_salary_payment(gen_random_uuid(),m,current_date,15001,'Cash'); exception when others then if position('exceeds remaining salary' in sqlerrm)=0 then raise; end if; v_bad:=true; end;
 if not v_bad then raise exception 'Salary overpayment was not rejected'; end if;
 perform public.reverse_expense(sal_exp,'Staging QA reversal');
 if (select status from public.expenses where id=sal_exp and owner_id=u)<>'Reversed' then raise exception 'Salary expense reversal failed'; end if;
 perform set_config('request.jwt.claim.sub',current_setting('mnd.other_owner'),true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('mnd.other_owner'),'role','authenticated')::text,true);
 if exists(select 1 from public.customers where id=c) or exists(select 1 from public.simple_bills where id=bill) or exists(select 1 from public.salary_months where id=m) then raise exception 'Cross-owner record visible'; end if;
 v_bad:=false;
 begin perform public.record_customer_payment(c,1,current_date,'Cash',null,inv,'qa-isolation-'||v_marker); exception when others then v_bad:=true; end;
 if not v_bad then raise exception 'Cross-owner payment was permitted'; end if;
 raise notice 'PASS: quick bill, void, stock, ledger payment, salary idempotency/overpayment and expense reversal. All test records will roll back.';
end $$;
reset role;
select 'PASS - staging smoke assertions completed; test data rolled back by next statement' as result;
rollback;
