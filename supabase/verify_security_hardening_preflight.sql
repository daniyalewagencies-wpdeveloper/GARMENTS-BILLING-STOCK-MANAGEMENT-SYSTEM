-- Read-only preflight for migration 202612080005_security_hardening.sql.
-- Returns one row; no data or privileges are changed.
with
expected_tables(table_name) as (
  values
    ('profiles'), ('business_settings'), ('document_sequences'), ('audit_logs'),
    ('customers'), ('brands'), ('customer_brands'), ('services'),
    ('customer_service_rates'), ('stock_lots'), ('stock_movements'),
    ('daily_entries'), ('daily_entry_items'), ('invoices'), ('invoice_items'),
    ('invoice_entry_links'), ('ledger_entries')
),
expected_functions(function_name, signature) as (
  values
    ('receive_stock', 'public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text)'),
    ('record_stock_usage', 'public.record_stock_usage(uuid,date,integer,text,text)'),
    ('finalize_invoice', 'public.finalize_invoice(uuid)'),
    ('cancel_invoice', 'public.cancel_invoice(uuid,text)'),
    ('create_daily_entry', 'public.create_daily_entry(jsonb,jsonb)'),
    ('save_draft_invoice', 'public.save_draft_invoice(jsonb,jsonb,uuid[],uuid)'),
    ('cancel_daily_entry', 'public.cancel_daily_entry(uuid)')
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
  where rolname in (
    current_user, 'postgres', 'supabase_admin', 'anon',
    'authenticated', 'mnd_data_mutator'
  )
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
        'unsafe_for_api_or_public',
          coalesce(grantee.rolname in ('anon', 'authenticated'), false)
          or acl.grantee = 0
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
