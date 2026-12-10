-- Read only. Intended for staging after all migrations; does not alter Auth or records.
with expected(name) as (values ('receive_stock'),('record_stock_usage'),('create_daily_entry'),('save_draft_invoice'),('finalize_invoice'),('cancel_invoice'),('cancel_daily_entry'),('post_customer_opening_balance'),('record_customer_payment'),('apply_customer_credit'),('reverse_customer_payment'),('save_expense_category'),('record_expense'),('reverse_expense'),('update_business_settings'),('record_salary_payment'),('simple_bill_total'),('simple_bill_summary')),
tabs as materialized(select oid,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p'))
select (select count(*) from tabs) as public_tables,
(select count(*) from tabs where relrowsecurity) as rls_tables,
(select count(*) from expected e join pg_proc p on p.proname=e.name and p.pronamespace='public'::regnamespace) as expected_rpcs_present,
(select count(*) from expected e join pg_proc p on p.proname=e.name and p.pronamespace='public'::regnamespace where has_function_privilege('authenticated',p.oid,'EXECUTE')) as authenticated_rpcs,
(select count(*) from expected e join pg_proc p on p.proname=e.name and p.pronamespace='public'::regnamespace where has_function_privilege('anon',p.oid,'EXECUTE')) as anon_rpcs,
(select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.proowner=(select oid from pg_roles where rolname='mnd_data_mutator') and p.prosrc like '%mnd_private.request_uid()%') as fixed_mutation_rpcs,
(select count(*) from pg_policies where schemaname='public' and roles @> array['mnd_data_mutator']::name[] and coalesce(qual,'')||coalesce(with_check,'') like '%mnd_private.request_uid()%') as fixed_mutator_policies,
(select count(*) from tabs where has_table_privilege('anon',oid,'SELECT') or has_any_column_privilege('anon',oid,'INSERT,UPDATE')) as anonymous_accessible_tables,
(select count(*) from tabs where has_table_privilege('authenticated',oid,'DELETE,TRUNCATE')) as auth_destructive_tables,
has_schema_privilege('mnd_data_mutator','mnd_private','USAGE') as helper_private_schema,
has_function_privilege('mnd_data_mutator','mnd_private.request_uid()','EXECUTE') as helper_uid_execute,
has_schema_privilege('authenticated','mnd_private','USAGE') as api_private_access,
(select not rolbypassrls and not rolcanlogin and not rolinherit from pg_roles where rolname='mnd_data_mutator') as helper_restricted;
