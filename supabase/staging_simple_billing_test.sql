-- Isolated staging only. Run after migrations 001-004 and 009.
-- Replace the same UUID placeholder in both claims with a dedicated staging auth user's ID.
-- Run the entire script in Supabase SQL Editor as the project database administrator.
-- This exercises the authenticated owner path and rolls back all test rows at the end.
begin;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;

do $quick_bill_staging_test$
declare
  v_owner uuid := auth.uid();
  v_bill_id uuid := gen_random_uuid();
  v_jobs jsonb := '[
    {"title":"BOYS SHORTS — ASIF MAMU","rows":[{"service":"Packing","quantity":"3331","rate":"20"},{"service":"Checking","quantity":"92","rate":"6"}]},
    {"title":"SHORTS — JUNAID AKBAR BHAI","rows":[{"service":"Checking","quantity":"6907","rate":"8"}]},
    {"title":"MHRAN TOWN PANT","rows":[{"service":"Checking","quantity":"4562","rate":"8"},{"service":"Style","quantity":"2660","rate":"10"}]},
    {"title":"RASHID-MANS PANT","rows":[{"service":"Checking","quantity":"2704","rate":"8"},{"service":"Style","quantity":"1090","rate":"10"}]}
  ]'::jsonb;
  v_subtotals numeric[];
  v_count_before bigint;
  v_count_after bigint;
  v_total_before numeric;
  v_total_after numeric;
  v_summary_count_before bigint;
  v_summary_count_after bigint;
  v_summary_total_before numeric;
  v_summary_total_after numeric;
  v_saved_total numeric;
  v_daily_before bigint;
  v_daily_after bigint;
  v_stock_before bigint;
  v_stock_after bigint;
  v_count bigint;
  v_missing text[];
  v_round integer;
  v_other_table text;
  v_posting_counts_before jsonb := '{}'::jsonb;
  v_posting_counts_after jsonb := '{}'::jsonb;
begin
  if v_owner is null then
    raise exception 'JWT claim did not resolve to an authenticated staging owner';
  end if;
  if not exists(select 1 from public.profiles where id=v_owner) then
    raise exception 'The staging auth user must have its existing owner profile';
  end if;
  if (select relrowsecurity from pg_class where oid='public.simple_bills'::regclass) is distinct from true then
    raise exception 'RLS is not enabled on simple_bills';
  end if;
  if not has_any_column_privilege('authenticated','public.simple_bills','INSERT')
     or has_table_privilege('authenticated','public.simple_bills','DELETE')
     or has_table_privilege('authenticated','public.simple_bills','TRUNCATE')
     or has_column_privilege('authenticated','public.simple_bills','owner_id','UPDATE') then
    raise exception 'Quick Bill API privileges do not match the least-privilege policy';
  end if;

  select array_agg(required.name order by required.ordinal)
  into v_missing
  from unnest(array[
    'Press','Press one piece packing','Checking','Recheck','Rafoo','Gun wash',
    'Full wash','Press Master packing','Tally','Alter','Packing','Style'
  ]) with ordinality required(name,ordinal)
  where not exists(
    select 1 from public.services s
    where s.owner_id=v_owner and s.is_active
      and lower(btrim(s.name))=lower(required.name)
  );
  if coalesce(array_length(v_missing,1),0)>0 then
    raise exception 'Required active Quick Bill services are missing: %',array_to_string(v_missing,', ');
  end if;

  select array_agg(public.simple_bill_total(jsonb_build_array(job)) order by ordinal)
  into v_subtotals
  from jsonb_array_elements(v_jobs) with ordinality rows(job,ordinal);
  if v_subtotals is distinct from array[67172,55256,63096,32532]::numeric[] then
    raise exception 'Per-job reference totals differ: %',v_subtotals;
  end if;
  if public.simple_bill_total(v_jobs) is distinct from 218056::numeric then
    raise exception 'Four-job Rashid Press total must equal Rs. 218,056';
  end if;

  select count(*) into v_count_before from public.simple_bills where owner_id=v_owner;
  select coalesce(sum(total),0) into v_total_before from public.simple_bills where owner_id=v_owner and status='Active';
  select bill_count,total_amount::numeric into v_summary_count_before,v_summary_total_before
    from public.simple_bill_summary(null,null);
  select count(*) into v_daily_before from public.daily_entries where owner_id=v_owner;
  select count(*) into v_stock_before from public.stock_movements where owner_id=v_owner;
  foreach v_other_table in array array['ledger_entries','payments','expenses'] loop
    if to_regclass(format('public.%I',v_other_table)) is not null
       and has_table_privilege('authenticated',format('public.%I',v_other_table),'SELECT') then
      execute format('select count(*) from public.%I where owner_id=$1',v_other_table)
        into v_count using v_owner;
      v_posting_counts_before := v_posting_counts_before || jsonb_build_object(v_other_table,v_count);
    end if;
  end loop;

  perform set_config('quick_bill_staging_test.bill_id',v_bill_id::text,true);
  insert into public.simple_bills(id,owner_id,bill_date,business_name,jobs)
  values(v_bill_id,v_owner,current_date,'Rashid Press',v_jobs);

  select total into v_saved_total from public.simple_bills
  where id=v_bill_id and owner_id=v_owner and status='Active';
  if v_saved_total is distinct from 218056::numeric then
    raise exception 'Saved generated bill total is %, expected Rs. 218,056',v_saved_total;
  end if;

  -- Re-read the saved document three times, matching the read-only reprint/PDF path.
  for v_round in 1..3 loop
    select total into v_saved_total from public.simple_bills
    where id=v_bill_id and owner_id=v_owner and status='Active';
    if v_saved_total is distinct from 218056::numeric then
      raise exception 'Saved bill changed during read-only reprint check';
    end if;
  end loop;

  select count(*) into v_count_after from public.simple_bills where owner_id=v_owner;
  select coalesce(sum(total),0) into v_total_after from public.simple_bills where owner_id=v_owner and status='Active';
  select bill_count,total_amount::numeric into v_summary_count_after,v_summary_total_after
    from public.simple_bill_summary(null,null);
  if v_count_after<>v_count_before+1 or v_total_after<>v_total_before+218056 then
    raise exception 'Bill save/re-read duplicated or lost a document';
  end if;
  if v_summary_count_after<>v_summary_count_before+1
     or v_summary_total_after<>v_summary_total_before+218056 then
    raise exception 'Owner summary did not reflect exactly one saved bill';
  end if;

  select count(*) into v_count from public.simple_bills where owner_id<>v_owner;
  if v_count<>0 then
    raise exception 'Owner RLS exposed another owner''s Quick Bills';
  end if;

  select count(*) into v_daily_after from public.daily_entries where owner_id=v_owner;
  select count(*) into v_stock_after from public.stock_movements where owner_id=v_owner;
  if v_daily_after<>v_daily_before or v_stock_after<>v_stock_before then
    raise exception 'Quick Bill unexpectedly changed legacy daily entries or stock movements';
  end if;
  foreach v_other_table in array array['ledger_entries','payments','expenses'] loop
    if to_regclass(format('public.%I',v_other_table)) is not null
       and has_table_privilege('authenticated',format('public.%I',v_other_table),'SELECT') then
      execute format('select count(*) from public.%I where owner_id=$1',v_other_table)
        into v_count using v_owner;
      v_posting_counts_after := v_posting_counts_after || jsonb_build_object(v_other_table,v_count);
    end if;
  end loop;
  if v_posting_counts_after is distinct from v_posting_counts_before then
    raise exception 'Quick Bill changed payment, ledger, or expense records';
  end if;

  perform set_config('quick_bill_staging_test.result','PASS',true);
end;
$quick_bill_staging_test$;

select current_setting('quick_bill_staging_test.result') as quick_bill_staging_result,
       id,bill_date,business_name,total,jobs->0->>'title' as first_job,
       jsonb_array_length(jobs) as job_count,status
from public.simple_bills
where id=current_setting('quick_bill_staging_test.bill_id')::uuid;

rollback;
