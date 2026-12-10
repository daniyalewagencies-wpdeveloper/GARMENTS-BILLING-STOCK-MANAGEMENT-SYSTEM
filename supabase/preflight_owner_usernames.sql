-- Read-only preflight for the EXISTING staging project before migration 011.
-- Confirm the connected Supabase session is project nnyygqrxalgmpeeooykx before running.
do $$
declare
  has_username_column boolean;
  has_duplicate_usernames boolean;
  has_invalid_usernames boolean;
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Expected existing public.profiles table was not found';
  end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'username'
  ) into has_username_column;

  if has_username_column then
    execute 'select exists (select 1 from public.profiles where username is not null group by lower(username) having count(*) > 1)'
      into has_duplicate_usernames;
    execute 'select exists (select 1 from public.profiles where username is not null and username !~ ''^[a-z0-9][a-z0-9._-]{2,29}$'')'
      into has_invalid_usernames;
    if has_duplicate_usernames or has_invalid_usernames then
      raise exception 'Existing usernames conflict with migration 011 constraints';
    end if;
  end if;
end;
$$;

select
  coalesce((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), false)
    as profiles_rls_enabled,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_owner'
      and roles @> array['authenticated']::name[]
  ) as owner_select_policy_present,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_update_owner'
      and roles @> array['authenticated']::name[]
  ) as owner_update_policy_present,
  has_table_privilege('authenticated', 'public.profiles', 'update')
    as authenticated_update_grant_present,
  not has_table_privilege('anon', 'public.profiles', 'select')
    as anonymous_profile_lookup_is_denied,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'username'
  ) as username_column_already_exists;
