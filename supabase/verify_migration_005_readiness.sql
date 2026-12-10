-- Targeted, read-only check for a previous 005 attempt. Returns one JSON row
-- and a migration-history notice when that history table exists.
-- It checks transaction outcome fingerprints and role prerequisites only;
-- it does not read business data or modify the database.
with
expected_tables(table_name) as (
  values
    ('profiles'), ('business_settings'), ('document_sequences'), ('audit_logs'),
    ('customers'), ('brands'), ('customer_brands'), ('services'),
    ('customer_service_rates'), ('stock_lots'), ('stock_movements'),
    ('daily_entries'), ('daily_entry_items'), ('invoices'), ('invoice_items'),
    ('invoice_entry_links'), ('ledger_entries')
),
expected_functions(signature) as (
  values
    ('public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text)'),
    ('public.record_stock_usage(uuid,date,integer,text,text)'),
    ('public.finalize_invoice(uuid)'),
    ('public.cancel_invoice(uuid,text)'),
    ('public.create_daily_entry(jsonb,jsonb)'),
    ('public.save_draft_invoice(jsonb,jsonb,uuid[],uuid)'),
    ('public.cancel_daily_entry(uuid)')
),
runtime as (
  select jsonb_build_object(
    'current_role',current_user,
    'server_version_num',current_setting('server_version_num')::integer,
    'current_role_superuser',coalesce((select rolsuper from pg_roles where rolname=current_user),false),
    'current_role_create_role',coalesce((select rolcreaterole from pg_roles where rolname=current_user),false),
    'migration_history_relation_exists',to_regclass('supabase_migrations.schema_migrations') is not null
  ) as value
),
helper as (
  select
    helper_role.oid,
    case when helper_role.oid is null then null else jsonb_build_object(
      'login',helper_role.rolcanlogin,'inherit',helper_role.rolinherit,
      'superuser',helper_role.rolsuper,'create_database',helper_role.rolcreatedb,
      'create_role',helper_role.rolcreaterole,'replication',helper_role.rolreplication,
      'bypass_rls',helper_role.rolbypassrls
    ) end as attributes
  from (select oid,rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls
        from pg_roles where rolname='mnd_data_mutator') helper_role
  right join (select 1) sentinel on true
),
helper_memberships as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'member',member_role.rolname,
    'grantor',grantor_role.rolname,
    'membership_options',to_jsonb(membership)
  ) order by member_role.rolname),'[]'::jsonb) as value
  from helper
  join pg_auth_members membership on membership.roleid=helper.oid
  join pg_roles member_role on member_role.oid=membership.member
  left join pg_roles grantor_role on grantor_role.oid=membership.grantor
),
table_state as (
  select jsonb_agg(jsonb_build_object(
    'table',expected.table_name,
    'exists',relation.oid is not null,
    'owner',owner_role.rolname,
    'rls_enabled',coalesce(relation.relrowsecurity,false),
    'mutator_owns_table',coalesce(owner_role.rolname='mnd_data_mutator',false)
  ) order by expected.table_name) as value
  from expected_tables expected
  left join pg_class relation on relation.relname=expected.table_name
    and relation.relnamespace='public'::regnamespace
  left join pg_roles owner_role on owner_role.oid=relation.relowner
),
mutation_fingerprint as (
  select jsonb_build_object(
    'mutator_owner_policy_count',(
      select count(*) from pg_policies
      where schemaname='public' and roles @> array['mnd_data_mutator']::name[]
    ),
    'expected_mutator_owner_policy_count',16,
    'security_definer_functions_owned_by_mutator',(
      select count(*)
      from expected_functions expected
      join pg_proc proc on proc.oid=to_regprocedure(expected.signature)
      where proc.prosecdef and proc.proowner=(select oid from helper)
    ),
    'expected_security_definer_function_count',7,
    'authenticated_truncate_on_business_tables',(
      select count(*) from expected_tables expected
      join pg_class relation on relation.relname=expected.table_name
        and relation.relnamespace='public'::regnamespace
      where has_table_privilege('authenticated',relation.oid,'TRUNCATE')
    ),
    'authenticated_dml_on_restricted_tables',(
      select count(*) from expected_tables expected
      join pg_class relation on relation.relname=expected.table_name
        and relation.relnamespace='public'::regnamespace
      where expected.table_name in (
        'audit_logs','document_sequences','stock_lots','stock_movements',
        'daily_entries','daily_entry_items','invoices','invoice_items',
        'invoice_entry_links','ledger_entries'
      )
        and (
          has_table_privilege('authenticated',relation.oid,'INSERT')
          or has_table_privilege('authenticated',relation.oid,'UPDATE')
          or has_table_privilege('authenticated',relation.oid,'DELETE')
        )
    ),
    'authenticated_destructive_privilege_count',(
      select count(*) from expected_tables expected
      join pg_class relation on relation.relname=expected.table_name
        and relation.relnamespace='public'::regnamespace
      where has_table_privilege('authenticated',relation.oid,'TRUNCATE')
         or has_table_privilege('authenticated',relation.oid,'DELETE')
         or has_table_privilege('authenticated',relation.oid,'REFERENCES')
         or has_table_privilege('authenticated',relation.oid,'TRIGGER')
    )
  ) as value
)
select jsonb_pretty(jsonb_build_object(
  'runtime',(select value from runtime),
  'helper_role_exists',(select oid is not null from helper),
  'helper_role_attributes',(select attributes from helper),
  'helper_role_memberships',(select value from helper_memberships),
  'api_roles_can_assume_helper',case when (select oid from helper) is null then null
    else pg_has_role('anon','mnd_data_mutator','MEMBER')
      or pg_has_role('authenticated','mnd_data_mutator','MEMBER') end,
  'business_table_state',(select value from table_state),
  'migration_005_commit_fingerprint',(select value from mutation_fingerprint)
)) as migration_005_readiness;

do $migration_history$
declare
  v_relation regclass := to_regclass('supabase_migrations.schema_migrations');
  v_versions text;
begin
  if v_relation is null then
    raise notice 'Migration history relation is absent; the catalog fingerprint above is the source for determining whether 005 committed. Do not replay 001-004.';
    return;
  end if;
  execute format(
    'select coalesce(string_agg(version::text, '', '' order by version::text), ''(none)'') from %s where version::text = any ($1)',
    v_relation
  ) into v_versions using array[
    '202612080001','202612080002','202612080003','202612080004',
    '202612080005'
  ];
  raise notice 'Recorded migration versions 001-005: %',v_versions;
end;
$migration_history$;
