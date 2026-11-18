-- Chat room metadata for administrators and a readiness gate for group mentors.
-- A group may receive a mentor only after every published role has a member.

create or replace function public.admin_assign_mentor(
  p_mentor_user_id uuid, p_simulation_id text, p_group_id uuid default null
)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_id uuid;
  v_group public.project_groups%rowtype;
  v_definition jsonb;
  v_required integer;
begin
  if not public.is_current_user_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  if not exists(select 1 from public.mentor_profiles where user_id=p_mentor_user_id) then raise exception 'Mentor profile not found'; end if;
  if p_group_id is not null then
    select g.* into v_group
      from public.project_groups g
      join public.simulations s on s.id=g.simulation_id
      where g.id=p_group_id and g.simulation_id=p_simulation_id
      for update of g;
    if not found then raise exception 'Group does not belong to project'; end if;
    select s.definition into v_definition from public.simulations s where s.id=p_simulation_id;
    if v_group.status <> 'forming' then raise exception 'Group must be forming before mentor assignment'; end if;
    v_required := coalesce((v_definition->>'maxMembers')::integer, 0);
    if (select count(*) from public.group_members where group_id=p_group_id) < v_required then
      raise exception 'Group must be complete before mentor assignment';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(coalesce(v_definition->'roles','[]'::jsonb)) role_def
      where not exists (
        select 1 from public.group_members member
        where member.group_id=p_group_id and member.role_id=role_def->>'id'
      )
    ) then
      raise exception 'Every project role must have a member before mentor assignment';
    end if;
  end if;
  insert into public.mentor_assignments(mentor_user_id,simulation_id,group_id)
    values(p_mentor_user_id,p_simulation_id,p_group_id)
    returning id into v_id;
  return v_id;
end;$$;
revoke all on function public.admin_assign_mentor(uuid,text,uuid) from public,anon;
grant execute on function public.admin_assign_mentor(uuid,text,uuid) to authenticated;

create or replace function public.admin_list_chat_rooms()
returns table(
  assignment_id uuid,
  simulation_id text,
  simulation_title text,
  group_id uuid,
  participant_user_id uuid,
  mentor_user_id uuid,
  mentor_name text,
  room_type text,
  room_name text,
  member_count integer,
  required_members integer,
  room_ready boolean
)
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_current_user_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  return query
    select a.id, a.simulation_id, s.title, a.group_id, a.participant_user_id,
      a.mentor_user_id, mp.name,
      case when a.group_id is null then 'individual' else 'group' end,
      case when a.group_id is null then coalesce(u.email::text, 'Peserta') else g.name end,
      case when a.group_id is null then 1 else (select count(*)::integer from public.group_members gm where gm.group_id=a.group_id) end,
      case when a.group_id is null then 1 else coalesce((s.definition->>'maxMembers')::integer, 0) end,
      case when a.group_id is null then true else g.status='active' or (
        (select count(*) from public.group_members gm where gm.group_id=a.group_id) = coalesce((s.definition->>'maxMembers')::integer, 0)
      ) end
    from public.mentor_assignments a
    join public.simulations s on s.id=a.simulation_id
    join public.mentor_profiles mp on mp.user_id=a.mentor_user_id
    left join public.project_groups g on g.id=a.group_id
    left join auth.users u on u.id=a.participant_user_id
    order by s.title, room_type, room_name;
end;$$;
revoke all on function public.admin_list_chat_rooms() from public,anon;
grant execute on function public.admin_list_chat_rooms() to authenticated;
