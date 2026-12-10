-- Already applied to production as 20261210012409. Audit/reference only.
begin;
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
do $$ begin
 if has_function_privilege('anon','public.rls_auto_enable()','EXECUTE') or has_function_privilege('authenticated','public.rls_auto_enable()','EXECUTE') then raise exception 'Unexpected API execute privilege'; end if;
 if not exists(select 1 from pg_event_trigger where evtname='ensure_rls' and evtenabled='O' and evtfoid=to_regprocedure('public.rls_auto_enable()')) then raise exception 'Automatic RLS event trigger was not preserved';end if;
end $$;
notify pgrst,'reload schema';
commit;
