-- Consolidated, read-only integration preflight for migrations 001-008.
-- Returns one JSON row plus migration-history notices; no data or privileges change.
with
expected_tables(table_name) as (
  values
    ('profiles'), ('business_settings'), ('document_sequences'), ('audit_logs'),
    ('customers'), ('brands'), ('customer_brands'), ('services'),
    ('customer_service_rates'), ('stock_lots'), ('stock_movements'),
    ('daily_entries'), ('daily_entry_items'), ('invoices'), ('invoice_items'),
    ('invoice_entry_links'), ('ledger_entries'), ('payments'),
    ('payment_allocations'), ('customer_credits'), ('customer_credit_usage'),
    ('expense_categories'), ('expenses')
),
expected_functions(function_name, signature) as (
  values
    ('receive_stock', 'public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text)'),
    ('record_stock_usage', 'public.record_stock_usage(uuid,date,integer,text,text)'),
    ('finalize_invoice', 'public.finalize_invoice(uuid)'),
    ('cancel_invoice', 'public.cancel_invoice(uuid,text)'),
    ('create_daily_entry', 'public.create_daily_entry(jsonb,jsonb)'),
    ('save_draft_invoice', 'public.save_draft_invoice(jsonb,jsonb,uuid[],uuid)'),
    ('cancel_daily_entry', 'public.cancel_daily_entry(uuid)'),
    ('post_customer_opening_balance', 'public.post_customer_opening_balance(uuid,numeric,date)'),
    ('record_customer_payment', 'public.record_customer_payment(uuid,numeric,date,text,text,uuid,text)'),
    ('apply_customer_credit', 'public.apply_customer_credit(uuid,uuid,numeric,text)'),
    ('reverse_customer_payment', 'public.reverse_customer_payment(uuid,text)'),
    ('save_expense_category', 'public.save_expense_category(uuid,text,boolean)'),
    ('record_expense', 'public.record_expense(uuid,date,text,numeric,text,text,uuid,uuid,text)'),
    ('reverse_expense', 'public.reverse_expense(uuid,text)'),
    ('update_business_settings', 'public.update_business_settings(jsonb)')
),
table_status as (
  select jsonb_agg(
    jsonb_build_object(
      'table', expected.table_name,
      'exists', relation.oid is not null,
      'owner', owner_role.rolname,
      'rls_enabled', relation.relrowsecurity,
      'rls_forced', relation.relforcerowsecurity,
      'effective_privileges', case when relation.oid is null then null else
        jsonb_build_object(
          'authenticated_select', has_table_privilege('authenticated', relation.oid, 'SELECT'),
          'authenticated_insert', has_table_privilege('authenticated', relation.oid, 'INSERT'),
          'authenticated_update', has_table_privilege('authenticated', relation.oid, 'UPDATE'),
          'authenticated_delete', has_table_privilege('authenticated', relation.oid, 'DELETE'),
          'authenticated_truncate', has_table_privilege('authenticated', relation.oid, 'TRUNCATE'),
          'authenticated_references', has_table_privilege('authenticated', relation.oid, 'REFERENCES'),
          'authenticated_trigger', has_table_privilege('authenticated', relation.oid, 'TRIGGER'),
          'anon_select', has_table_privilege('anon', relation.oid, 'SELECT'),
          'anon_insert', has_table_privilege('anon', relation.oid, 'INSERT'),
          'anon_update', has_table_privilege('anon', relation.oid, 'UPDATE'),
          'anon_delete', has_table_privilege('anon', relation.oid, 'DELETE'),
          'anon_truncate', has_table_privilege('anon', relation.oid, 'TRUNCATE')
        )
      end
    ) order by expected.table_name
  ) as value
  from expected_tables expected
  left join pg_class relation
    on relation.relname = expected.table_name
   and relation.relnamespace = 'public'::regnamespace
  left join pg_roles owner_role on owner_role.oid = relation.relowner
),
policy_status as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'table', tablename,
        'policy', policyname,
        'roles', roles,
        'command', cmd,
        'using', qual,
        'with_check', with_check
      ) order by tablename, policyname
    ),
    '[]'::jsonb
  ) as value
  from pg_policies
  where schemaname = 'public'
    and tablename in (select table_name from expected_tables)
),
role_status as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'role', rolname,
        'login', rolcanlogin,
        'superuser', rolsuper,
        'create_role', rolcreaterole,
        'bypass_rls', rolbypassrls
      ) order by rolname
    ),
    '[]'::jsonb
  ) as value
  from pg_roles
  where rolname in (current_user, 'postgres', 'supabase_admin', 'anon', 'authenticated', 'mnd_data_mutator')
),
membership_status as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'granted_role', granted_role.rolname,
        'member', member_role.rolname,
        'grantor', grantor_role.rolname,
        'membership_options', to_jsonb(membership)
      ) order by member_role.rolname
    ),
    '[]'::jsonb
  ) as value
  from pg_auth_members membership
  join pg_roles granted_role on granted_role.oid = membership.roleid
  join pg_roles member_role on member_role.oid = membership.member
  left join pg_roles grantor_role on grantor_role.oid = membership.grantor
  where granted_role.rolname = 'mnd_data_mutator'
),
function_status as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'function', expected.function_name,
        'signature', expected.signature,
        'exists', proc.oid is not null,
        'owner', owner_role.rolname,
        'security_definer', proc.prosecdef,
        'configuration', proc.proconfig,
        'anon_execute', case when proc.oid is null then null
          else has_function_privilege('anon', proc.oid, 'EXECUTE') end,
        'authenticated_execute', case when proc.oid is null then null
          else has_function_privilege('authenticated', proc.oid, 'EXECUTE') end
      ) order by expected.function_name
    ),
    '[]'::jsonb
  ) as value
  from expected_functions expected
  left join pg_proc proc
    on proc.oid = to_regprocedure(expected.signature)
  left join pg_roles owner_role on owner_role.oid = proc.proowner
),
default_acl_status as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'creator', creator.rolname,
        'schema', coalesce(namespace.nspname, '<global>'),
        'object_type', defaults.defaclobjtype,
        'grantee', case when acl.grantee = 0 then 'PUBLIC' else grantee.rolname end,
        'privilege', acl.privilege_type,
        'grantable', acl.is_grantable,
        'managed_supabase_admin_default', creator.rolname = 'supabase_admin',
        'unsafe_for_api_or_public',
          coalesce(grantee.rolname in ('anon', 'authenticated'), false)
          or acl.grantee = 0,
        'blocks_application_migration',
          creator.rolname = 'postgres'
          and (coalesce(grantee.rolname in ('anon', 'authenticated'), false)
            or acl.grantee = 0)
      ) order by creator.rolname, defaults.defaclobjtype, grantee.rolname, acl.privilege_type
    ),
    '[]'::jsonb
  ) as value
  from pg_default_acl defaults
  join pg_roles creator on creator.oid = defaults.defaclrole
  left join pg_namespace namespace on namespace.oid = defaults.defaclnamespace
  cross join lateral aclexplode(defaults.defaclacl) acl
  left join pg_roles grantee on grantee.oid = acl.grantee
  where (
      defaults.defaclnamespace = 0
      or namespace.nspname = 'public'
    )
    and defaults.defaclobjtype in ('r', 'S', 'f')
),
business_counts as (
  select jsonb_build_object(
    'auth_users', (select count(*) from auth.users),
    'profiles', (select count(*) from public.profiles),
    'auth_users_with_profile',
      (select count(*) from auth.users u join public.profiles p on p.id = u.id),
    'business_settings', (select count(*) from public.business_settings),
    'auth_users_with_settings',
      (select count(*) from auth.users u join public.business_settings s on s.owner_id = u.id)
  ) as value
),
billing_integrity as (
  select jsonb_build_object(
    'daily_entry_subtotal_mismatch_count', (
      select count(*)
      from (
        select entry.id
        from public.daily_entries entry
        left join public.daily_entry_items item
          on item.owner_id = entry.owner_id and item.daily_entry_id = entry.id
        group by entry.id, entry.subtotal
        having coalesce(sum(item.amount), 0) <> entry.subtotal
      ) mismatches
    ),
    'invoice_item_subtotal_mismatch_count', (
      select count(*)
      from (
        select invoice.id
        from public.invoices invoice
        left join public.invoice_items item
          on item.owner_id = invoice.owner_id and item.invoice_id = invoice.id
        group by invoice.id, invoice.subtotal
        having coalesce(sum(item.amount), 0) <> invoice.subtotal
      ) mismatches
    ),
    'consolidated_source_subtotal_mismatch_count', (
      select count(*)
      from (
        select invoice.id
        from public.invoices invoice
        join public.invoice_entry_links link
          on link.owner_id = invoice.owner_id and link.invoice_id = invoice.id
        join public.daily_entry_items item
          on item.owner_id = link.owner_id and item.id = link.daily_entry_item_id
        group by invoice.id, invoice.subtotal
        having sum(item.amount) <> invoice.subtotal
      ) mismatches
    ),
    'multiple_active_invoices_per_daily_item_count', (
      select count(*)
      from (
        select link.owner_id, link.daily_entry_item_id
        from public.invoice_entry_links link
        join public.invoices invoice
          on invoice.owner_id = link.owner_id and invoice.id = link.invoice_id
        where invoice.lifecycle_status <> 'Cancelled'
        group by link.owner_id, link.daily_entry_item_id
        having count(*) > 1
      ) duplicates
    )
  ) as value
)
select jsonb_pretty(jsonb_build_object(
  'runtime', jsonb_build_object(
    'current_role', current_user,
    'server_version_num', current_setting('server_version_num')::integer,
    'migration_history_relation', to_regclass('supabase_migrations.schema_migrations'),
    'current_role_superuser',
      (select rolsuper from pg_roles where rolname = current_user),
    'current_role_create_role',
      (select rolcreaterole from pg_roles where rolname = current_user)
  ),
  'roles', role_status.value,
  'mnd_data_mutator_memberships', membership_status.value,
  'tables_and_effective_privileges', table_status.value,
  'rls_policies', policy_status.value,
  'rpc_functions', function_status.value,
  'public_schema_default_acls', default_acl_status.value,
  'owner_profile_settings_counts', business_counts.value,
  'billing_integrity_counts', billing_integrity.value
)) as security_hardening_preflight
from table_status, policy_status, role_status, membership_status,
     function_status, default_acl_status, business_counts, billing_integrity;

-- Confirms whether API-visible columns used by dashboard/report queries exist.
with expected_columns(table_name, column_name) as (
  values
    ('invoices','owner_id'),('invoices','invoice_date'),('invoices','grand_total'),
    ('invoices','remaining_balance'),('invoices','lifecycle_status'),('invoices','payment_status'),
    ('payments','owner_id'),('payments','payment_date'),('payments','amount'),('payments','status'),
    ('expenses','owner_id'),('expenses','expense_date'),('expenses','amount'),('expenses','status'),
    ('stock_lots','owner_id'),('stock_lots','received_quantity'),('stock_lots','used_quantity'),
    ('daily_entries','owner_id'),('daily_entries','id'),('daily_entries','status'),
    ('expense_categories','owner_id'),('expense_categories','id'),('expense_categories','name')
)
select jsonb_pretty(coalesce(jsonb_agg(jsonb_build_object(
  'table', expected.table_name,
  'column', expected.column_name,
  'exists', column_info.attname is not null
) order by expected.table_name, expected.column_name), '[]'::jsonb)) as dashboard_query_columns
from expected_columns expected
left join pg_class relation
  on relation.relname = expected.table_name
 and relation.relnamespace = 'public'::regnamespace
left join pg_attribute column_info
  on column_info.attrelid = relation.oid
 and column_info.attname = expected.column_name
 and not column_info.attisdropped;

-- Migration version history is read dynamically so an absent history table is safe.
do $migration_history$
declare
  v_relation regclass := to_regclass('supabase_migrations.schema_migrations');
  v_versions text;
begin
  if v_relation is null then
    raise notice 'Migration history relation is absent; compare the catalog with the reported/manual migration evidence. Do not replay existing SQL.';
    return;
  end if;
  execute format(
    'select coalesce(string_agg(version::text, '', '' order by version::text), ''(none)'') from %s where version::text = any ($1)',
    v_relation
  ) into v_versions using array[
    '202612080001','202612080002','202612080003','202612080004',
    '202612080005','202612080006','202612080007','202612080008'
  ];
  raise notice 'Recorded migration versions 001-008: %', v_versions;
end;
$migration_history$;
