-- Supabase keeps pgcrypto functions in the extensions schema. The group RPC
-- uses an empty search_path, so the function must be schema-qualified.
create or replace function public.project_group_change(
  p_action text, p_simulation_id text, p_role_id text default null,
  p_group_name text default null, p_invite_code text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_sim public.simulations%rowtype;
  v_group public.project_groups%rowtype;
  v_role jsonb;
  v_capacity int;
  v_count int;
  v_limit int;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into v_sim from public.simulations where id = p_simulation_id and status = 'ready';
  if not found or coalesce(v_sim.definition->>'projectType','individual') <> 'group' then raise exception 'Group project not available'; end if;
  if not exists (select 1 from public.simulation_entitlements e where e.user_id = v_uid and e.simulation_id = p_simulation_id and e.status = 'active') then
    raise exception 'Personal access required' using errcode = '42501';
  end if;
  if p_action in ('create','join') then
    if exists (select 1 from public.group_members where simulation_id = p_simulation_id and user_id = v_uid) then raise exception 'Already in a group'; end if;
    select value into v_role from jsonb_array_elements(coalesce(v_sim.definition->'roles','[]'::jsonb)) where value->>'id' = p_role_id;
    if v_role is null then raise exception 'Role not found'; end if;
    v_capacity := (v_role->>'capacity')::int;
    if v_capacity < 1 then raise exception 'Invalid role capacity'; end if;
    if p_action = 'create' then
      if char_length(trim(coalesce(p_group_name,''))) not between 3 and 60 then raise exception 'Invalid group name'; end if;
      insert into public.project_groups(simulation_id,name,invite_code,owner_user_id)
      values(p_simulation_id,trim(p_group_name),upper(substr(encode(extensions.gen_random_bytes(9),'hex'),1,8)),v_uid)
      returning * into v_group;
    else
      select * into v_group from public.project_groups where simulation_id = p_simulation_id and invite_code = upper(trim(p_invite_code)) for update;
      if not found then raise exception 'Invite code not found'; end if;
      if v_group.status <> 'forming' then raise exception 'Group already started'; end if;
    end if;
    select count(*) into v_count from public.group_members where group_id = v_group.id;
    v_limit := (v_sim.definition->>'maxMembers')::int;
    if v_count >= v_limit then raise exception 'Group is full'; end if;
    select count(*) into v_count from public.group_members where group_id = v_group.id and role_id = p_role_id;
    if v_count >= v_capacity then raise exception 'Role is full'; end if;
    insert into public.group_members(group_id,simulation_id,user_id,role_id) values(v_group.id,p_simulation_id,v_uid,p_role_id);
    update public.simulation_entitlements set project_mode='group',selected_role_id=p_role_id,group_id=v_group.id
      where user_id=v_uid and simulation_id=p_simulation_id;
  else
    select g.* into v_group from public.project_groups g join public.group_members m on m.group_id = g.id
      where m.user_id = v_uid and m.simulation_id = p_simulation_id for update of g;
    if not found then raise exception 'Group membership not found'; end if;
    if p_action = 'start' then
      if v_group.owner_user_id <> v_uid then raise exception 'Only group owner can start' using errcode = '42501'; end if;
      update public.project_groups set status = 'active' where id = v_group.id;
    elsif p_action = 'leave' then
      if v_group.status <> 'forming' then raise exception 'Cannot leave after project starts'; end if;
      delete from public.group_members where group_id = v_group.id and user_id = v_uid;
      update public.simulation_entitlements set selected_role_id=null,group_id=null
        where user_id=v_uid and simulation_id=p_simulation_id;
      select count(*) into v_count from public.group_members where group_id = v_group.id;
      if v_count = 0 then delete from public.project_groups where id = v_group.id;
      elsif v_group.owner_user_id = v_uid then
        update public.project_groups set owner_user_id = (select user_id from public.group_members where group_id = v_group.id order by joined_at limit 1) where id = v_group.id;
      end if;
      return '{}'::jsonb;
    else raise exception 'Unknown group action'; end if;
  end if;
  return jsonb_build_object('id',v_group.id);
end;
$$;

revoke all on function public.project_group_change(text,text,text,text,text) from public, anon;
grant execute on function public.project_group_change(text,text,text,text,text) to authenticated;
