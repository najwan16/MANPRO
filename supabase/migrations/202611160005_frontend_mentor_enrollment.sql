-- Penugasan mentor khusus peserta untuk kelas Frontend. Akses yang muncul di
-- antrean saat ini berasal dari aktivasi checkout demonstrasi, bukan bukti bayar.
alter table public.mentor_assignments
  add column if not exists participant_user_id uuid references auth.users(id) on delete cascade;
create unique index if not exists mentor_assignment_participant_unique
  on public.mentor_assignments(participant_user_id, simulation_id)
  where participant_user_id is not null;

drop policy if exists "mentor assignment scope" on public.mentor_assignments;
create policy "mentor assignment scope" on public.mentor_assignments for select to authenticated
  using (mentor_user_id=auth.uid() or public.is_current_user_admin() or
    (participant_user_id=auth.uid() and exists (
      select 1 from public.simulation_entitlements e
      where e.user_id=auth.uid() and e.simulation_id=public.mentor_assignments.simulation_id and e.status='active')) or
    (participant_user_id is null and group_id is not null and public.is_project_group_member(group_id)) or
    (participant_user_id is null and group_id is null and exists (
      select 1 from public.simulation_entitlements e
      where e.user_id=auth.uid() and e.simulation_id=public.mentor_assignments.simulation_id and e.status='active')));

drop policy if exists "mentor profile scope" on public.mentor_profiles;
create policy "mentor profile scope" on public.mentor_profiles for select to authenticated
  using (user_id=auth.uid() or public.is_current_user_admin() or exists (
    select 1 from public.mentor_assignments a
    where a.mentor_user_id=user_id and (
      a.participant_user_id=auth.uid() or
      (a.participant_user_id is null and a.group_id is not null and public.is_project_group_member(a.group_id)) or
      (a.participant_user_id is null and a.group_id is null and exists (
        select 1 from public.simulation_entitlements e
        where e.user_id=auth.uid() and e.simulation_id=a.simulation_id and e.status='active')))));

create or replace function public.admin_list_frontend_enrollments()
returns table(participant_user_id uuid, participant_email text, simulation_id text,
  simulation_title text, activated_at timestamptz, mentor_user_id uuid)
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_current_user_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  return query select e.user_id, u.email::text, e.simulation_id, s.title,
    e.created_at, a.mentor_user_id
  from public.simulation_entitlements e
  join auth.users u on u.id=e.user_id
  join public.simulations s on s.id=e.simulation_id
  left join public.mentor_assignments a on a.participant_user_id=e.user_id and a.simulation_id=e.simulation_id
  where e.simulation_id='frontend-developer' and e.status='active'
  order by e.created_at desc;
end;$$;
revoke all on function public.admin_list_frontend_enrollments() from public,anon;
grant execute on function public.admin_list_frontend_enrollments() to authenticated;

create or replace function public.admin_assign_frontend_mentor(p_participant_user_id uuid,p_mentor_user_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if not public.is_current_user_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  if not exists(select 1 from public.mentor_profiles where user_id=p_mentor_user_id) then raise exception 'Mentor profile not found'; end if;
  if not exists(select 1 from public.simulation_entitlements where user_id=p_participant_user_id and simulation_id='frontend-developer' and status='active')
    then raise exception 'Participant does not have course access'; end if;
  insert into public.mentor_assignments(mentor_user_id,simulation_id,participant_user_id)
  values(p_mentor_user_id,'frontend-developer',p_participant_user_id)
  on conflict (participant_user_id,simulation_id) where participant_user_id is not null
    do update set mentor_user_id=excluded.mentor_user_id
  returning id into v_id;
  return v_id;
end;$$;
revoke all on function public.admin_assign_frontend_mentor(uuid,uuid) from public,anon;
grant execute on function public.admin_assign_frontend_mentor(uuid,uuid) to authenticated;

create or replace function public.open_mentoring_request(p_assignment_id uuid,p_title text,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_assignment public.mentor_assignments%rowtype; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v_assignment from public.mentor_assignments where id=p_assignment_id;
  if not found then raise exception 'Mentor assignment not found'; end if;
  if v_assignment.participant_user_id is not null and v_assignment.participant_user_id<>auth.uid()
    then raise exception 'This mentor is assigned to another participant' using errcode='42501'; end if;
  if not exists(select 1 from public.simulation_entitlements where user_id=auth.uid() and simulation_id=v_assignment.simulation_id and status='active')
    then raise exception 'Personal access required' using errcode='42501'; end if;
  if v_assignment.group_id is not null and not public.is_project_group_member(v_assignment.group_id)
    then raise exception 'Group access required' using errcode='42501'; end if;
  insert into public.mentoring_requests(assignment_id,author_user_id,title)
    values(p_assignment_id,auth.uid(),trim(p_title)) returning id into v_id;
  insert into public.mentoring_messages(request_id,author_user_id,body)
    values(v_id,auth.uid(),trim(p_body));
  return v_id;
end;$$;
revoke all on function public.open_mentoring_request(uuid,text,text) from public,anon;
grant execute on function public.open_mentoring_request(uuid,text,text) to authenticated;
