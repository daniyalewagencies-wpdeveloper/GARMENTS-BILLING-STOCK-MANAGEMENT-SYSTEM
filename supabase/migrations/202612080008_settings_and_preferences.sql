-- Phase 6: business settings and printer preferences.
-- This migration does not create or modify remote database records.
begin;

alter table public.business_settings
  add column if not exists printer_name text,
  add column if not exists printer_paper_size text not null default 'a4',
  add column if not exists last_test_print_at timestamptz,
  add column if not exists dashboard_layout text not null default 'default';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname='business_settings_printer_paper_size_valid'
      and conrelid='public.business_settings'::regclass
  ) then
    alter table public.business_settings
      add constraint business_settings_printer_paper_size_valid
      check(printer_paper_size in ('a4','58','80'));
  end if;
end;
$$;

create or replace function public.update_business_settings(p_settings jsonb)
returns public.business_settings
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_owner uuid := mnd_private.request_uid();
  v_settings public.business_settings%rowtype;
begin
  if v_owner is null then raise exception 'authentication required'; end if;
  if p_settings is null or jsonb_typeof(p_settings)<> 'object' then
    raise exception 'settings payload is required';
  end if;

  update public.business_settings
  set business_name=coalesce(nullif(btrim(p_settings->>'business_name'),''),business_name),
      logo_url=nullif(p_settings->>'logo_url',''),
      phone=nullif(p_settings->>'phone',''),
      email=nullif(p_settings->>'email',''),
      address=nullif(p_settings->>'address',''),
      invoice_header=nullif(p_settings->>'invoice_header',''),
      invoice_footer=nullif(p_settings->>'invoice_footer',''),
      terms_and_conditions=nullif(p_settings->>'terms_and_conditions',''),
      invoice_prefix=coalesce(nullif(p_settings->>'invoice_prefix',''),invoice_prefix),
      show_previous_outstanding=coalesce((p_settings->>'show_previous_outstanding')::boolean,show_previous_outstanding),
      show_optional_reference=coalesce((p_settings->>'show_optional_reference')::boolean,show_optional_reference),
      printer_name=nullif(p_settings->>'printer_name',''),
      printer_paper_size=coalesce(nullif(p_settings->>'printer_paper_size',''),printer_paper_size),
      dashboard_layout=coalesce(nullif(p_settings->>'dashboard_layout',''),dashboard_layout),
      updated_at=now()
  where owner_id=v_owner
  returning * into v_settings;

  if not found then
    insert into public.business_settings(owner_id,business_name,logo_url,phone,email,address,
      invoice_header,invoice_footer,terms_and_conditions,invoice_prefix,
      show_previous_outstanding,show_optional_reference,printer_name,
      printer_paper_size,dashboard_layout)
    values(v_owner,
      coalesce(nullif(btrim(p_settings->>'business_name'),''),''),
      nullif(p_settings->>'logo_url',''),
      nullif(p_settings->>'phone',''),
      nullif(p_settings->>'email',''),
      nullif(p_settings->>'address',''),
      nullif(p_settings->>'invoice_header',''),
      nullif(p_settings->>'invoice_footer',''),
      nullif(p_settings->>'terms_and_conditions',''),
      coalesce(nullif(p_settings->>'invoice_prefix',''),'INV-'),
      coalesce((p_settings->>'show_previous_outstanding')::boolean,true),
      coalesce((p_settings->>'show_optional_reference')::boolean,true),
      nullif(p_settings->>'printer_name',''),
      coalesce(nullif(p_settings->>'printer_paper_size',''),'a4'),
      coalesce(nullif(p_settings->>'dashboard_layout',''),'default'))
    returning * into v_settings;
  end if;

  insert into public.audit_logs(owner_id,action_type,record_type,record_id,reason,new_values)
  values(v_owner,'settings_update','business_settings',v_settings.id::text,null,
    to_jsonb(v_settings));

  return v_settings;
end;
$$;

revoke all on function public.update_business_settings(jsonb) from public,anon,authenticated;
-- Grant RPC access before transferring ownership: the migration role does not inherit the helper.
grant execute on function public.update_business_settings(jsonb) to authenticated;

grant create on schema public to mnd_data_mutator;
alter function public.update_business_settings(jsonb) set search_path to pg_catalog;
alter function public.update_business_settings(jsonb) owner to mnd_data_mutator;


revoke all on table public.business_settings from anon,authenticated,public,mnd_data_mutator;
grant select on table public.business_settings to authenticated;
grant select,insert,update on table public.business_settings to mnd_data_mutator;

-- The helper role needed schema CREATE only while taking ownership of the
-- security-definer RPCs in migrations 005-008. It is no longer needed afterward.
revoke create on schema public from mnd_data_mutator;

commit;
