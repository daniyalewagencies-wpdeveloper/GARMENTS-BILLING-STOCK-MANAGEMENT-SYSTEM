-- Run in STAGING only, using an existing dedicated QA Auth user. No persistent writes.
begin;
select set_config('mnd.test_owner','00000000-0000-0000-0000-000000000000',true);
select set_config('request.jwt.claim.sub',current_setting('mnd.test_owner'),true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('mnd.test_owner'),'role','authenticated')::text,true);
set local role authenticated;
do $$
declare u uuid:=auth.uid(); c uuid; b uuid; s uuid; inv uuid; k text:=gen_random_uuid()::text;
begin
 if u is null or not exists(select 1 from public.profiles where id=u) then raise exception 'Set a real staging QA owner first'; end if;
 insert into public.customers(owner_id,customer_code,name) values(u,'QA-'||k,'QA advance') returning id into c;
 insert into public.brands(owner_id,brand_code,name) values(u,'QA-'||k,'QA brand') returning id into b;
 insert into public.customer_brands(owner_id,customer_id,brand_id) values(u,c,b);
 select id into s from public.services where owner_id=u and name='Checking' limit 1;
 perform public.record_customer_payment(c,300,current_date,'Cash',null,null,'advance-'||k);
 inv:=public.save_draft_invoice(jsonb_build_object('customer_id',c,'brand_id',b,'invoice_date',current_date),jsonb_build_array(jsonb_build_object('service_id',s,'quantity','100','rate_source','override','override_rate','10')),null,null);
 perform public.finalize_invoice(inv);
 perform public.apply_customer_credit(c,inv,200,'apply-'||k);
 perform public.apply_customer_credit(c,inv,200,'apply-'||k);
 if (select balance from public.customer_credits where owner_id=u and customer_id=c)<>100 then raise exception 'Advance credit balance mismatch'; end if;
 if (select remaining_balance from public.invoices where id=inv)<>800 then raise exception 'Invoice credit balance mismatch'; end if;
 if (select sum(debit-credit) from public.ledger_entries where customer_id=c)<>700 then raise exception 'Advance double counted in ledger'; end if;
 if (select sum(amount) from public.payments where customer_id=c and status='Active')<>300 then raise exception 'Cash receipt mismatch'; end if;
end $$;
reset role;
select 'PASS - advance, credit application, ledger and payment idempotency' as result;
rollback;
