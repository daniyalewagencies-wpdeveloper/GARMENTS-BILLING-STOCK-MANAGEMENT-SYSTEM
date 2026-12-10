-- Read-only post-migration integration verification. Run once after the approved
-- migrations 005-010 have completed. Returns one JSON row; no records are changed.
-- Supabase-managed supabase_admin defaults are reported separately from
-- postgres defaults; only the latter govern the app migration creator's objects.
with
expected_tables(table_name) as (
  values
    ('profiles'), ('business_settings'), ('document_sequences'), ('audit_logs'),
    ('customers'), ('brands'), ('customer_brands'), ('services'),
    ('customer_service_rates'), ('stock_lots'), ('stock_movements'),
    ('daily_entries'), ('daily_entry_items'), ('invoices'), ('invoice_items'),
    ('invoice_entry_links'), ('ledger_entries'), ('payments'),
    ('payment_allocations'), ('customer_credits'), ('customer_credit_usage'),
    ('expense_categories'), ('expenses'), ('simple_bills'), ('employees'), ('salary_months'), ('salary_payments')
),
expected_rpcs(function_name, signature) as (
  values
    ('receive_stock', 'public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text)'),
    ('record_stock_usage', 'public.record_stock_usage(uuid,date,integer,text,text)'),
    ('create_daily_entry', 'public.create_daily_entry(jsonb,jsonb)'),
    ('save_draft_invoice', 'public.save_draft_invoice(jsonb,jsonb,uuid[],uuid)'),
    ('finalize_invoice', 'public.finalize_invoice(uuid)'),
    ('cancel_invoice', 'public.cancel_invoice(uuid,text)'),
    ('cancel_daily_entry', 'public.cancel_daily_entry(uuid)'),
    ('post_customer_opening_balance', 'public.post_customer_opening_balance(uuid,numeric,date)'),
    ('record_customer_payment', 'public.record_customer_payment(uuid,numeric,date,text,text,uuid,text)'),
    ('apply_customer_credit', 'public.apply_customer_credit(uuid,uuid,numeric,text)'),
    ('reverse_customer_payment', 'public.reverse_customer_payment(uuid,text)'),
    ('save_expense_category', 'public.save_expense_category(uuid,text,boolean)'),
    ('record_expense', 'public.record_expense(uuid,date,text,numeric,text,text,uuid,uuid,text)'),
    ('reverse_expense', 'public.reverse_expense(uuid,text)'),
    ('update_business_settings', 'public.update_business_settings(jsonb)'),
    ('record_salary_payment', 'public.record_salary_payment(uuid,uuid,date,numeric,text)'),
    ('simple_bill_total', 'public.simple_bill_total(jsonb)'),
    ('simple_bill_summary', 'public.simple_bill_summary(date,date)')
),
table_checks as (
  select jsonb_agg(jsonb_build_object(
    'table', expected.table_name,
    'exists', relation.oid is not null,
    'rls_enabled', coalesce(relation.relrowsecurity,false),
    'rls_forced', coalesce(relation.relforcerowsecurity,false),
    'authenticated_select', coalesce(has_table_privilege('authenticated',relation.oid,'SELECT'),false),
    'authenticated_insert', coalesce(has_table_privilege('authenticated',relation.oid,'INSERT'),false),
    'authenticated_update', coalesce(has_table_privilege('authenticated',relation.oid,'UPDATE'),false),
    'authenticated_column_insert',coalesce(has_any_column_privilege('authenticated',relation.oid,'INSERT'),false),
    'authenticated_column_update',coalesce(has_any_column_privilege('authenticated',relation.oid,'UPDATE'),false),
    'authenticated_delete', coalesce(has_table_privilege('authenticated',relation.oid,'DELETE'),false),
    'authenticated_truncate', coalesce(has_table_privilege('authenticated',relation.oid,'TRUNCATE'),false),
    'anon_any_table_access', case when relation.oid is null then null else
      (has_table_privilege('anon',relation.oid,'SELECT')
       or has_table_privilege('anon',relation.oid,'INSERT')
       or has_table_privilege('anon',relation.oid,'UPDATE')
       or has_table_privilege('anon',relation.oid,'DELETE')
       or has_table_privilege('anon',relation.oid,'TRUNCATE')
       or has_table_privilege('anon',relation.oid,'REFERENCES')
       or has_table_privilege('anon',relation.oid,'TRIGGER')
       or has_any_column_privilege('anon',relation.oid,'SELECT')
       or has_any_column_privilege('anon',relation.oid,'INSERT')
       or has_any_column_privilege('anon',relation.oid,'UPDATE')) end
  ) order by expected.table_name) as value
  from expected_tables expected
  left join pg_class relation on relation.relname=expected.table_name
    and relation.relnamespace='public'::regnamespace
),
column_checks as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'table', expected.table_name,
    'column', expected.column_name,
    'exists', attribute.attname is not null
  ) order by expected.table_name,expected.column_name),'[]'::jsonb) as value
  from (values
    ('invoices','owner_id'),('invoices','invoice_date'),('invoices','grand_total'),
    ('invoices','remaining_balance'),('invoices','lifecycle_status'),('invoices','payment_status'),
    ('payments','owner_id'),('payments','payment_date'),('payments','amount'),('payments','status'),
    ('payment_allocations','owner_id'),('payment_allocations','payment_id'),('payment_allocations','invoice_id'),
    ('expenses','owner_id'),('expenses','expense_date'),('expenses','amount'),('expenses','status'),
    ('stock_lots','owner_id'),('stock_lots','received_quantity'),('stock_lots','used_quantity'),
    ('daily_entries','owner_id'),('daily_entries','status'),
    ('business_settings','printer_paper_size'),('business_settings','dashboard_layout'),
    ('simple_bills','jobs'),('simple_bills','total'),('simple_bills','status'),
    ('employees','monthly_salary'),('salary_months','amount_due'),('salary_payments','expense_id')
  ) expected(table_name,column_name)
  left join pg_class relation on relation.relname=expected.table_name
    and relation.relnamespace='public'::regnamespace
  left join pg_attribute attribute on attribute.attrelid=relation.oid
    and attribute.attname=expected.column_name and not attribute.attisdropped
),
policy_checks as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'table', tablename,'policy',policyname,'roles',roles,'command',cmd,
    'using',qual,'with_check',with_check
  ) order by tablename,policyname),'[]'::jsonb) as value
  from pg_policies
  where schemaname='public'
    and tablename in (select table_name from expected_tables)
),
rpc_checks as (
  select jsonb_agg(jsonb_build_object(
    'function',expected.function_name,'signature',expected.signature,
    'exists',proc.oid is not null,'owner',owner_role.rolname,
    'security_definer',coalesce(proc.prosecdef,false),'configuration',proc.proconfig,
    'authenticated_execute',case when proc.oid is null then false
      else has_function_privilege('authenticated',proc.oid,'EXECUTE') end,
    'anon_execute',case when proc.oid is null then false
      else has_function_privilege('anon',proc.oid,'EXECUTE') end
  ) order by expected.function_name) as value
  from expected_rpcs expected
  left join pg_proc proc on proc.oid=to_regprocedure(expected.signature)
  left join pg_roles owner_role on owner_role.oid=proc.proowner
),
helper_role as (
  select case when role.oid is null then jsonb_build_object('exists',false)
    else jsonb_build_object(
      'exists',true,'login',role.rolcanlogin,'inherit',role.rolinherit,
      'superuser',role.rolsuper,'create_role',role.rolcreaterole,
      'bypass_rls',role.rolbypassrls,
      'api_role_is_member',pg_has_role('anon','mnd_data_mutator','MEMBER')
        or pg_has_role('authenticated','mnd_data_mutator','MEMBER')
    ) end as value
  from (select oid,rolcanlogin,rolinherit,rolsuper,rolcreaterole,rolbypassrls
        from pg_roles where rolname='mnd_data_mutator') role
  right join (select 1) sentinel on true
),
default_acl_status as (
  select
    count(*) filter(where creator.rolname='postgres') as postgres_api_or_public_defaults,
    count(*) filter(where creator.rolname='supabase_admin') as supabase_admin_managed_defaults
  from pg_default_acl defaults
  join pg_roles creator on creator.oid=defaults.defaclrole
  left join pg_namespace namespace on namespace.oid=defaults.defaclnamespace
  cross join lateral aclexplode(defaults.defaclacl) privilege
  left join pg_roles grantee on grantee.oid=privilege.grantee
  where (defaults.defaclnamespace=0 or namespace.nspname='public')
    and creator.rolname in ('postgres','supabase_admin')
    and defaults.defaclobjtype in ('r','S','f')
    and (privilege.grantee=0 or grantee.rolname in ('anon','authenticated'))
)
select jsonb_pretty(jsonb_build_object(
  'database',jsonb_build_object(
    'server_version_num',current_setting('server_version_num')::integer,
    'current_role',current_user,
    'migration_history_relation_exists',to_regclass('supabase_migrations.schema_migrations') is not null
  ),
  'helper_role',(select value from helper_role),
  'default_acl_entries',(select jsonb_build_object(
    'postgres_api_or_public_defaults',postgres_api_or_public_defaults,
    'supabase_admin_managed_defaults',supabase_admin_managed_defaults
  ) from default_acl_status),
  'tables_and_privileges',(select value from table_checks),
  'required_columns',(select value from column_checks),
  'rls_policies',(select value from policy_checks),
  'rpc_functions',(select value from rpc_checks)
)) as database_integration_verification;
