-- Published group definitions must remain usable when some roles are empty.
create or replace function public.validate_group_publication()
returns trigger language plpgsql set search_path='' as $$
declare
  v_role jsonb;
  v_task jsonb;
  v_dep jsonb;
  v_roles jsonb := coalesce(new.definition->'roles','[]'::jsonb);
  v_tasks jsonb := coalesce(new.definition->'projectTasks','[]'::jsonb);
  v_ids text[] := '{}';
  v_capacity int := 0;
begin
  if new.status <> 'ready' or coalesce(new.definition->>'projectType','individual') <> 'group' then return new; end if;
  if jsonb_typeof(v_roles) <> 'array' or jsonb_array_length(v_roles)=0 or jsonb_typeof(v_tasks) <> 'array' or jsonb_array_length(v_tasks)=0 then
    raise exception 'Group publication requires roles and tasks';
  end if;
  for v_role in select value from jsonb_array_elements(v_roles) loop
    if coalesce(v_role->>'id','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or v_role->>'id'=any(v_ids) or
       trim(coalesce(v_role->>'name',''))='' or trim(coalesce(v_role->>'description',''))='' or
       coalesce(v_role->>'capacity','') !~ '^[0-9]+$' or (v_role->>'capacity')::int < 1 then
      raise exception 'Invalid group role';
    end if;
    v_ids := array_append(v_ids,v_role->>'id');
    v_capacity := v_capacity+(v_role->>'capacity')::int;
  end loop;
  if coalesce(new.definition->>'maxMembers','') !~ '^[0-9]+$' or (new.definition->>'maxMembers')::int not between 1 and v_capacity then
    raise exception 'Invalid group member limit';
  end if;
  for v_task in select value from jsonb_array_elements(v_tasks) loop
    if not (v_task->>'roleId'=any(v_ids)) then raise exception 'Every group task requires a valid role'; end if;
    for v_dep in select value from jsonb_array_elements(coalesce(v_task->'sharedDependencies','[]'::jsonb)) loop
      if not (v_dep->>'roleId'=any(v_ids)) or trim(coalesce(v_dep->>'fallback',''))='' then
        raise exception 'Cross-role dependency requires an admin fallback';
      end if;
    end loop;
  end loop;
  for v_role in select value from jsonb_array_elements(v_roles) loop
    if not exists(select 1 from jsonb_array_elements(v_tasks) as task(value) where task.value->>'roleId'=v_role->>'id') then
      raise exception 'Every group role requires at least one task';
    end if;
  end loop;
  return new;
end;$$;
drop trigger if exists validate_group_publication on public.simulations;
create trigger validate_group_publication before insert or update of status,definition on public.simulations
for each row execute function public.validate_group_publication();
