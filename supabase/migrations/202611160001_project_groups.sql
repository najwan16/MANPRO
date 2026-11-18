-- Additive group model. Membership and capacity changes only happen in these RPCs.
create table if not exists public.project_groups (
  id uuid primary key default gen_random_uuid(),
  simulation_id text not null references public.simulations(id),
  name text not null check (char_length(name) between 3 and 60),
  invite_code text not null unique,
  owner_user_id uuid not null references auth.users(id),
  status text not null default 'forming' check (status in ('forming','active')),
  created_at timestamptz not null default now(),
  unique (id, simulation_id)
);

create table if not exists public.group_members (
  group_id uuid not null,
  simulation_id text not null,
  user_id uuid not null references auth.users(id),
  role_id text not null,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id),
  unique (simulation_id, user_id),
  foreign key (group_id, simulation_id) references public.project_groups(id, simulation_id) on delete cascade
);

alter table public.simulation_attempts add column if not exists group_id uuid references public.project_groups(id);
alter table public.simulation_attempts add column if not exists role_id text;
alter table public.simulation_entitlements add column if not exists project_mode text not null default 'individual' check (project_mode in ('individual','group'));
alter table public.simulation_entitlements add column if not exists selected_role_id text;
alter table public.simulation_entitlements add column if not exists group_id uuid references public.project_groups(id);
alter table public.simulation_submissions add column if not exists group_id uuid references public.project_groups(id);
alter table public.simulation_submissions add column if not exists role_id text;

create index if not exists group_members_user_idx on public.group_members(user_id, simulation_id);
alter table public.project_groups enable row level security;
alter table public.group_members enable row level security;

create or replace function public.is_project_group_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = p_group_id and m.user_id = auth.uid());
$$;
revoke all on function public.is_project_group_member(uuid) from public, anon;
grant execute on function public.is_project_group_member(uuid) to authenticated;

create policy "members see own group" on public.project_groups for select to authenticated
  using (public.is_project_group_member(id) or public.is_current_user_admin());
create policy "members see group roles" on public.group_members for select to authenticated
  using (public.is_project_group_member(group_id) or public.is_current_user_admin());
grant select on public.project_groups, public.group_members to authenticated;
revoke insert, update, delete on public.project_groups, public.group_members from authenticated, anon;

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

create or replace function public.my_project_groups()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',g.id,'simulationId',g.simulation_id,'name',g.name,'inviteCode',g.invite_code,
    'status',g.status,'ownerIsSelf',g.owner_user_id=auth.uid(),
    'members',(select coalesce(jsonb_agg(jsonb_build_object(
      'isSelf',m.user_id=auth.uid(),'name',coalesce(u.raw_user_meta_data->>'full_name','Peserta'),
      'roleId',m.role_id,'joinedAt',m.joined_at,
      'completed',(select count(*) from public.simulation_submissions ss join public.simulation_attempts a on a.id=ss.attempt_id where a.user_id=m.user_id and a.group_id=g.id and a.status <> 'abandoned'),
      'total',(select count(*) from public.simulation_tasks t where t.simulation_id=g.simulation_id and t.definition->>'roleId'=m.role_id)
      ) order by m.joined_at),'[]'::jsonb)
      from public.group_members m join auth.users u on u.id=m.user_id where m.group_id=g.id)
  )),'[]'::jsonb)
  from public.project_groups g join public.group_members mine on mine.group_id=g.id and mine.user_id=auth.uid();
$$;
revoke all on function public.my_project_groups() from public, anon;
grant execute on function public.my_project_groups() to authenticated;
