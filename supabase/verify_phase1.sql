-- Run in the Supabase SQL Editor after applying 202612080001_foundation.sql.

select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'business_settings', 'document_sequences', 'audit_logs')
order by tablename;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('profiles', 'business_settings', 'document_sequences', 'audit_logs')
order by tablename, policyname;

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('profiles', 'business_settings', 'document_sequences', 'audit_logs')
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;

select trigger_name, event_object_schema, event_object_table
from information_schema.triggers
where (event_object_schema = 'auth' and event_object_table = 'users')
   or (event_object_schema = 'public' and trigger_name like '%set_updated_at')
order by event_object_table, trigger_name;

select tgname
from pg_trigger
where not tgisinternal
  and tgname = 'on_auth_user_created';
