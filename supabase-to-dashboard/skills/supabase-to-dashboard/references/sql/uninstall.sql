-- Supabase to Dashboard: uninstall.
-- Removes every public.dash_* function and the dash_private schema (with the admin list).
-- Touches nothing else. Safe to run more than once.

begin;

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname like 'dash\_%'
  loop
    execute format('drop function if exists %s', f.sig);
  end loop;
end;
$$;

drop schema if exists dash_private cascade;

commit;
