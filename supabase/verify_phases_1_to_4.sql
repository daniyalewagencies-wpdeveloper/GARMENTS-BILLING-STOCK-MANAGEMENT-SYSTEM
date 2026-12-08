-- Run in Supabase SQL Editor after applying migrations 202612080001 through 202612080004.

select tablename, rowsecurity
from pg_tables
where schemaname='public'
  and tablename in (
    'profiles','business_settings','document_sequences','audit_logs',
    'customers','brands','customer_brands','services','customer_service_rates',
    'stock_lots','stock_movements','daily_entries','daily_entry_items',
    'invoices','invoice_items','invoice_entry_links','ledger_entries'
  )
order by tablename;

select schemaname,tablename,policyname,roles,cmd
from pg_policies
where schemaname='public'
  and tablename in (
    'profiles','business_settings','document_sequences','audit_logs',
    'customers','brands','customer_brands','services','customer_service_rates',
    'stock_lots','stock_movements','daily_entries','daily_entry_items',
    'invoices','invoice_items','invoice_entry_links','ledger_entries'
  )
order by tablename,policyname;

select trigger_name,event_object_schema,event_object_table
from information_schema.triggers
where trigger_name='on_auth_user_created'
   or trigger_name like '%set_updated_at'
order by event_object_table,trigger_name;

select routine_name,routine_type
from information_schema.routines
where routine_schema='public'
  and routine_name in (
    'receive_stock','record_stock_usage','finalize_invoice','cancel_invoice',
    'create_daily_entry','save_draft_invoice','cancel_daily_entry','handle_new_auth_user'
  )
order by routine_name;

select
  p.proname as routine_name,
  pg_get_userbyid(p.proowner) as function_owner,
  p.prosecdef as security_definer,
  pg_get_function_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
  and p.proname in (
    'receive_stock','record_stock_usage','finalize_invoice','cancel_invoice',
    'create_daily_entry','save_draft_invoice','cancel_daily_entry'
  )
order by p.proname;

select
  rolname,rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,
  (select count(*) from pg_auth_members m where m.roleid=r.oid) as role_members
from pg_roles r
where rolname='mnd_data_mutator';

with role_names(role_name) as (
  values ('anon'::text),('authenticated'::text),('mnd_data_mutator'::text)
),
function_names(function_name) as (
  values
    ('public.receive_stock(uuid,uuid,date,integer,text,text,text,text,text)'),
    ('public.record_stock_usage(uuid,date,integer,text,text)'),
    ('public.finalize_invoice(uuid)'),
    ('public.cancel_invoice(uuid,text)'),
    ('public.create_daily_entry(jsonb,jsonb)'),
    ('public.save_draft_invoice(jsonb,jsonb,uuid[],uuid)'),
    ('public.cancel_daily_entry(uuid)')
)
select
  role_names.role_name,
  function_names.function_name,
  has_function_privilege(
    role_names.role_name,function_names.function_name,'EXECUTE'
  ) as effective_execute
from role_names
cross join function_names
where exists (select 1 from pg_roles where rolname=role_names.role_name)
order by role_names.role_name,function_names.function_name;

select
  role_names.role_name,
  has_sequence_privilege(
    role_names.role_name,'public.audit_logs_id_seq','USAGE'
  ) as can_use_audit_log_sequence,
  has_sequence_privilege(
    role_names.role_name,'public.audit_logs_id_seq','SELECT'
  ) as can_read_audit_log_sequence
from (values ('anon'::text),('authenticated'::text),('mnd_data_mutator'::text))
  as role_names(role_name)
where exists (select 1 from pg_roles where rolname=role_names.role_name)
order by role_names.role_name;

select grantee,table_name,privilege_type
from information_schema.role_table_grants
where table_schema='public'
  and grantee in ('anon','authenticated')
  and table_name in (
    'customers','brands','customer_brands','services','customer_service_rates',
    'stock_lots','stock_movements','daily_entries','daily_entry_items',
    'invoices','invoice_items','invoice_entry_links','ledger_entries'
  )
order by table_name,grantee,privilege_type;

select
  (select count(*) from auth.users) as auth_user_count,
  (select count(*) from public.profiles) as profile_count,
  (select count(*) from auth.users u join public.profiles p on p.id=u.id) as auth_users_with_profile,
  (select count(*) from public.business_settings) as business_settings_count,
  (select count(*) from auth.users u join public.business_settings s on s.owner_id=u.id) as auth_users_with_settings;

select to_regclass('supabase_migrations.schema_migrations') as migration_history_relation;

do $migration_history$
declare
  v_versions text;
begin
  if to_regclass('supabase_migrations.schema_migrations') is null then
    raise notice 'Supabase migration history relation is absent.';
    return;
  end if;

  execute
    'select string_agg(version, '', '' order by version)
       from supabase_migrations.schema_migrations
      where version = any ($1)'
    into v_versions
    using array[
      '202612080001','202612080002','202612080003','202612080004','202612080005'
    ];

  raise notice 'Recorded project migration versions: %', coalesce(v_versions, '(none)');
end;
$migration_history$;

with table_names(table_name) as (
  values
    ('profiles'),('business_settings'),('document_sequences'),('audit_logs'),
    ('customers'),('brands'),('customer_brands'),('services'),('customer_service_rates'),
    ('stock_lots'),('stock_movements'),('daily_entries'),('daily_entry_items'),
    ('invoices'),('invoice_items'),('invoice_entry_links'),('ledger_entries')
),
role_names(role_name) as (
  values ('anon'),('authenticated')
),
privilege_names(privilege_name) as (
  values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')
)
select
  role_names.role_name,
  table_names.table_name,
  privilege_names.privilege_name,
  has_table_privilege(
    role_names.role_name,
    format('public.%I', table_names.table_name),
    privilege_names.privilege_name
  ) as effective_privilege
from role_names
cross join table_names
cross join privilege_names
order by role_names.role_name,table_names.table_name,privilege_names.privilege_name;

select
  creator.rolname as object_creator,
  coalesce(schema_name.nspname, '<global>') as schema_name,
  case
    when acl.grantee = 0 then 'PUBLIC'
    else pg_get_userbyid(acl.grantee)
  end as grantee,
  acl.privilege_type,
  acl.is_grantable
from pg_default_acl defaults
left join pg_namespace schema_name on schema_name.oid=defaults.defaclnamespace
join pg_roles creator on creator.oid=defaults.defaclrole
cross join lateral aclexplode(defaults.defaclacl) acl
where defaults.defaclobjtype='r'
  and (defaults.defaclnamespace=0 or schema_name.nspname='public')
order by object_creator,schema_name,grantee,acl.privilege_type;
