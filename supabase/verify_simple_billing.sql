-- Read-only. Run after 009 if using the independent quick-bill path first.
select jsonb_pretty(jsonb_build_object(
  'table_exists',to_regclass('public.simple_bills') is not null,
  'rls_enabled',(select relrowsecurity from pg_class where oid=to_regclass('public.simple_bills')),
  'authenticated_read',has_table_privilege('authenticated',to_regclass('public.simple_bills'),'SELECT'),
  'authenticated_insert_columns',has_any_column_privilege('authenticated',to_regclass('public.simple_bills'),'INSERT'),
  'authenticated_can_delete',has_table_privilege('authenticated',to_regclass('public.simple_bills'),'DELETE'),
  'authenticated_can_truncate',has_table_privilege('authenticated',to_regclass('public.simple_bills'),'TRUNCATE'),
  'anon_read',has_table_privilege('anon',to_regclass('public.simple_bills'),'SELECT'),
  'anon_write',has_any_column_privilege('anon',to_regclass('public.simple_bills'),'INSERT,UPDATE'),
  'total_is_generated',(select attgenerated='s' from pg_attribute where attrelid=to_regclass('public.simple_bills') and attname='total'),
  'calculation_function_invoker',(select not prosecdef from pg_proc where oid=to_regprocedure('public.simple_bill_total(jsonb)')),
  'summary_function_invoker',(select not prosecdef from pg_proc where oid=to_regprocedure('public.simple_bill_summary(date,date)')),
  'rashid_press_reference_total',public.simple_bill_total('[{"title":"BOYS SHORTS — ASIF MAMU","rows":[{"service":"Packing","quantity":"3331","rate":"20"},{"service":"Checking","quantity":"92","rate":"6"}]},{"title":"SHORTS — JUNAID AKBAR BHAI","rows":[{"service":"Checking","quantity":"6907","rate":"8"}]},{"title":"MHRAN TOWN PANT","rows":[{"service":"Checking","quantity":"4562","rate":"8"},{"service":"Style","quantity":"2660","rate":"10"}]},{"title":"RASHID-MANS PANT","rows":[{"service":"Checking","quantity":"2704","rate":"8"},{"service":"Style","quantity":"1090","rate":"10"}]}]'::jsonb)
)) as quick_bill_verification;
