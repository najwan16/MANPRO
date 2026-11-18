-- Enforce the same readiness rule at the database boundary. UI checks alone
-- are not sufficient because the group RPC can also be called directly.
create or replace function public.validate_project_group_start()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_definition jsonb;
  v_required integer;
begin
  if new.status = 'active' and old.status <> 'active' then
    select definition into v_definition from public.simulations where id=new.simulation_id;
    v_required := coalesce((v_definition->>'maxMembers')::integer, 0);
    if (select count(*) from public.group_members where group_id=new.id) < v_required then
      raise exception 'Group must be complete before starting the project';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(coalesce(v_definition->'roles','[]'::jsonb)) role_def
      where not exists (
        select 1 from public.group_members member
        where member.group_id=new.id and member.role_id=role_def->>'id'
      )
    ) then
      raise exception 'Every project role must have a member before starting the project';
    end if;
    if not exists (select 1 from public.mentor_assignments where group_id=new.id) then
      raise exception 'Mentor assignment is required before starting the project';
    end if;
  end if;
  return new;
end;$$;

drop trigger if exists validate_project_group_start on public.project_groups;
create trigger validate_project_group_start
before update of status on public.project_groups
for each row execute function public.validate_project_group_start();
