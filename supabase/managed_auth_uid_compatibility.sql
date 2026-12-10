-- Already executed in rashid-press-staging. Only use for installations that ran the old 005-010 files.
begin;
create schema if not exists mnd_private;
revoke all on schema mnd_private from public,anon,authenticated;
grant usage on schema mnd_private to mnd_data_mutator;
create or replace function mnd_private.request_uid() returns uuid language sql stable security invoker set search_path=pg_catalog as $$
 select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
 (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'))::uuid
$$;
revoke all on function mnd_private.request_uid() from public,anon,authenticated;
grant execute on function mnd_private.request_uid() to mnd_data_mutator;
do $$ declare p record; begin
 for p in select tablename,policyname,qual,with_check from pg_policies where schemaname='public' and roles @> array['mnd_data_mutator']::name[] loop
  execute format('alter policy %I on public.%I%s%s',p.policyname,p.tablename,
    case when p.qual is null then '' else ' using ('||replace(p.qual,'auth.uid()','mnd_private.request_uid()')||')' end,
    case when p.with_check is null then '' else ' with check ('||replace(p.with_check,'auth.uid()','mnd_private.request_uid()')||')' end);
 end loop;
end $$;
grant create on schema public to mnd_data_mutator;
set local role mnd_data_mutator;
do $$ declare p record; begin
 for p in select oid from pg_proc where pronamespace='public'::regnamespace and proowner=(select oid from pg_roles where rolname=current_user) and prokind='f' loop
  execute replace(pg_get_functiondef(p.oid),'auth.uid()','mnd_private.request_uid()');
 end loop;
end $$;
reset role;
revoke create on schema public from mnd_data_mutator;
notify pgrst,'reload schema';
commit;
