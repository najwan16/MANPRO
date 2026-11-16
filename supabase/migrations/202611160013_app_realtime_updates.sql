-- Publish the application tables that drive live dashboards, progress,
-- mentor assignment, groups, and catalog updates.
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'simulation_entitlements', 'simulation_attempts', 'simulation_submissions',
    'user_app_state', 'project_groups', 'mentor_assignments',
    'simulation_companies', 'simulations', 'simulation_tasks'
  ] loop
    if to_regclass(format('public.%s', v_table)) is not null and not exists (
      select 1
      from pg_publication_rel pr
      join pg_publication p on p.oid=pr.prpubid
      join pg_class c on c.oid=pr.prrelid
      join pg_namespace n on n.oid=c.relnamespace
      where p.pubname='supabase_realtime'
        and n.nspname='public'
        and c.relname=v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end $$;

alter table public.simulation_entitlements replica identity full;
alter table public.simulation_attempts replica identity full;
alter table public.simulation_submissions replica identity full;
alter table public.user_app_state replica identity full;
alter table public.project_groups replica identity full;
alter table public.mentor_assignments replica identity full;
