-- Mentors are provisioned by administrators; public signup never grants this role.
create table if not exists public.mentor_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  source text not null check (source in ('company','simagang')),
  company_id text references public.simulation_companies(id),
  expertise text not null default '',
  bio text not null default '',
  created_at timestamptz not null default now(),
  check (source <> 'company' or company_id is not null)
);
create table if not exists public.mentor_assignments (
  id uuid primary key default gen_random_uuid(),
  mentor_user_id uuid not null references public.mentor_profiles(user_id),
  simulation_id text not null references public.simulations(id),
  group_id uuid references public.project_groups(id),
  created_at timestamptz not null default now(),
  unique (mentor_user_id, simulation_id, group_id)
);
create table if not exists public.mentoring_requests (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.mentor_assignments(id),
  author_user_id uuid not null references auth.users(id),
  title text not null check (char_length(title) between 5 and 160),
  status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.mentoring_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.mentoring_requests(id) on delete cascade,
  author_user_id uuid not null references auth.users(id),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists mentor_assignments_mentor_idx on public.mentor_assignments(mentor_user_id);
create index if not exists mentoring_requests_author_idx on public.mentoring_requests(author_user_id);
alter table public.mentor_profiles enable row level security;
alter table public.mentor_assignments enable row level security;
alter table public.mentoring_requests enable row level security;
alter table public.mentoring_messages enable row level security;
create policy "mentor profile scope" on public.mentor_profiles for select to authenticated
  using (user_id=auth.uid() or public.is_current_user_admin() or exists(select 1 from public.mentor_assignments a where a.mentor_user_id=user_id and (a.group_id is not null and public.is_project_group_member(a.group_id) or a.group_id is null and exists(select 1 from public.simulation_entitlements e where e.simulation_id=a.simulation_id and e.user_id=auth.uid() and e.status='active'))));
create policy "mentor assignment scope" on public.mentor_assignments for select to authenticated
  using (mentor_user_id=auth.uid() or public.is_current_user_admin() or (group_id is not null and public.is_project_group_member(group_id)) or (group_id is null and exists(select 1 from public.simulation_entitlements e where e.simulation_id=simulation_id and e.user_id=auth.uid() and e.status='active')));
create policy "mentoring request scope" on public.mentoring_requests for select to authenticated
  using (author_user_id=auth.uid() or public.is_current_user_admin() or exists(select 1 from public.mentor_assignments a where a.id=assignment_id and a.mentor_user_id=auth.uid()));
create policy "mentoring message scope" on public.mentoring_messages for select to authenticated
  using (exists(select 1 from public.mentoring_requests r join public.mentor_assignments a on a.id=r.assignment_id where r.id=request_id and (r.author_user_id=auth.uid() or a.mentor_user_id=auth.uid() or public.is_current_user_admin())));
grant select on public.mentor_profiles,public.mentor_assignments,public.mentoring_requests,public.mentoring_messages to authenticated;
revoke insert, update, delete on public.mentor_profiles,public.mentor_assignments,public.mentoring_requests,public.mentoring_messages from anon,authenticated;

create or replace function public.admin_provision_mentor(p_email text,p_name text,p_source text,p_company_id text,p_expertise text,p_bio text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid;
begin
  if not public.is_current_user_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  select id into v_uid from auth.users where lower(email)=lower(trim(p_email));
  if v_uid is null then raise exception 'Mentor must register first'; end if;
  insert into public.mentor_profiles(user_id,name,source,company_id,expertise,bio)
  values(v_uid,trim(p_name),p_source,nullif(p_company_id,''),coalesce(p_expertise,''),coalesce(p_bio,''))
  on conflict(user_id) do update set name=excluded.name,source=excluded.source,company_id=excluded.company_id,expertise=excluded.expertise,bio=excluded.bio;
  return v_uid;
end;$$;
revoke all on function public.admin_provision_mentor(text,text,text,text,text,text) from public,anon;
grant execute on function public.admin_provision_mentor(text,text,text,text,text,text) to authenticated;

create or replace function public.admin_assign_mentor(p_mentor_user_id uuid,p_simulation_id text,p_group_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if not public.is_current_user_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  if p_group_id is not null and not exists(select 1 from public.project_groups where id=p_group_id and simulation_id=p_simulation_id) then raise exception 'Group does not belong to project'; end if;
  if not exists(select 1 from public.mentor_profiles where user_id=p_mentor_user_id) then raise exception 'Mentor profile not found'; end if;
  insert into public.mentor_assignments(mentor_user_id,simulation_id,group_id) values(p_mentor_user_id,p_simulation_id,p_group_id) returning id into v_id;
  return v_id;
end;$$;
revoke all on function public.admin_assign_mentor(uuid,text,uuid) from public,anon;
grant execute on function public.admin_assign_mentor(uuid,text,uuid) to authenticated;

create or replace function public.open_mentoring_request(p_assignment_id uuid,p_title text,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_assignment public.mentor_assignments%rowtype; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v_assignment from public.mentor_assignments where id=p_assignment_id;
  if not found then raise exception 'Mentor assignment not found'; end if;
  if not exists(select 1 from public.simulation_entitlements where user_id=auth.uid() and simulation_id=v_assignment.simulation_id and status='active') then raise exception 'Personal access required' using errcode='42501'; end if;
  if v_assignment.group_id is not null and not public.is_project_group_member(v_assignment.group_id) then raise exception 'Group access required' using errcode='42501'; end if;
  insert into public.mentoring_requests(assignment_id,author_user_id,title) values(p_assignment_id,auth.uid(),trim(p_title)) returning id into v_id;
  insert into public.mentoring_messages(request_id,author_user_id,body) values(v_id,auth.uid(),trim(p_body));
  return v_id;
end;$$;
revoke all on function public.open_mentoring_request(uuid,text,text) from public,anon;
grant execute on function public.open_mentoring_request(uuid,text,text) to authenticated;

create or replace function public.reply_mentoring_request(p_request_id uuid,p_body text,p_close boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare v_request public.mentoring_requests%rowtype; v_mentor uuid;
begin
  select * into v_request from public.mentoring_requests where id=p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  select mentor_user_id into v_mentor from public.mentor_assignments where id=v_request.assignment_id;
  if auth.uid() <> v_mentor and auth.uid() <> v_request.author_user_id then raise exception 'Not assigned to this request' using errcode='42501'; end if;
  if v_request.status='closed' then raise exception 'Request is closed'; end if;
  insert into public.mentoring_messages(request_id,author_user_id,body) values(p_request_id,auth.uid(),trim(p_body));
  update public.mentoring_requests set status=case when p_close then 'closed' when auth.uid()=v_mentor then 'answered' else 'open' end,updated_at=now() where id=p_request_id;
end;$$;
revoke all on function public.reply_mentoring_request(uuid,text,boolean) from public,anon;
grant execute on function public.reply_mentoring_request(uuid,text,boolean) to authenticated;
