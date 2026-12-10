-- Executed in staging; run once after 010 for a new installation.
-- Adds defaults only to a newly created profile. No existing Auth records changed.
begin;
create or replace function mnd_private.seed_owner_defaults() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 insert into public.services(owner_id,service_code,name,default_rate,billing_unit)
 select new.id,'RP-'||v.code,v.name,0,'pieces'
 from (values ('01','Press'),('02','Press one piece packing'),('03','Checking'),('04','Recheck'),('05','Rafoo'),('06','Gun wash'),('07','Full wash'),('08','Press Master packing'),('09','Tally'),('10','Alter'),('11','Packing'),('12','Style')) v(code,name)
 where not exists(select 1 from public.services s where s.owner_id=new.id and lower(btrim(s.name))=lower(v.name))
 on conflict(owner_id,service_code) do nothing;
 insert into public.expense_categories(owner_id,name,is_active)
 select new.id,c.name,true from (values ('Electricity'),('Gas'),('Shop Rent'),('Salary'),('Labour'),('Transportation'),('Packing Material'),('Maintenance'),('Food and Tea'),('Miscellaneous')) c(name)
 where not exists(select 1 from public.expense_categories e where e.owner_id=new.id and lower(btrim(e.name))=lower(c.name))
 on conflict(owner_id,name) do nothing;
 return new;
end $$;
revoke all on function mnd_private.seed_owner_defaults() from public,anon,authenticated,mnd_data_mutator;
create trigger mnd_seed_owner_defaults after insert on public.profiles for each row execute function mnd_private.seed_owner_defaults();
notify pgrst,'reload schema';
commit;
