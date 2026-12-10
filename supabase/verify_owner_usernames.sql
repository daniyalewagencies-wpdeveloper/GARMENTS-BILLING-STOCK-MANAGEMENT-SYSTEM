-- Read-only post-migration checks. Run against staging after applying
-- 202612080011_owner_usernames.sql there; do not use this as a production rollout.
select
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'username'
      and is_nullable = 'YES'
  ) as username_column_is_optional,
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'profiles'
      and indexname = 'profiles_username_lower_unique'
      and indexdef ilike '%unique%lower(username)%'
  ) as case_insensitive_unique_index_exists,
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_username_format'
      and contype = 'c'
  ) as username_format_constraint_exists,
  coalesce((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), false)
    as profiles_rls_enabled,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_owner'
      and roles @> array['authenticated']::name[]
  ) as existing_owner_select_policy_retained,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_update_owner'
      and roles @> array['authenticated']::name[]
  ) as existing_owner_update_policy_retained,
  not has_table_privilege('anon', 'public.profiles', 'select')
    as anonymous_profile_lookup_is_denied;
