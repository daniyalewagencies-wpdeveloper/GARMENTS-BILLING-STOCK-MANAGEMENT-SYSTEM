-- Staging bootstrap was successful on PostgreSQL 17. Use only if no helper exists.
-- For an already provisioned helper use the read-only readiness check, not another CREATE ROLE.
begin;
set local createrole_self_grant = 'set';
create role mnd_data_mutator nologin noinherit nocreatedb nocreaterole noreplication nobypassrls;
do $$ begin
 if not pg_has_role(current_user,'mnd_data_mutator','SET') or pg_has_role(current_user,'mnd_data_mutator','USAGE') then raise exception 'role membership not safely set'; end if;
end $$;
commit;
