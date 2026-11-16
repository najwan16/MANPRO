-- Show every participant with an active demo entitlement and assign a mentor
-- for that exact simulation.
create unique index if not exists mentor_assignment_participant_unique
  on public.mentor_assignments(participant_user_id, simulation_id)
  where participant_user_id is not null;

create or replace function public.admin_list_active_enrollments()
returns table(participant_user_id uuid, participant_email text, simulation_id text,
  simulation_title text, activated_at timestamptz, mentor_user_id uuid)
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin required' using errcode='42501';
  end if;
  return query
    select e.user_id, u.email::text, e.simulation_id, s.title,
      e.created_at, a.mentor_user_id
    from public.simulation_entitlements e
    join auth.users u on u.id=e.user_id
    join public.simulations s on s.id=e.simulation_id
    left join public.mentor_assignments a
      on a.participant_user_id=e.user_id and a.simulation_id=e.simulation_id
    where e.status='active'
    order by e.created_at desc;
end;$$;
revoke all on function public.admin_list_active_enrollments() from public,anon;
grant execute on function public.admin_list_active_enrollments() to authenticated;

create or replace function public.admin_assign_participant_mentor(
  p_participant_user_id uuid, p_simulation_id text, p_mentor_user_id uuid
)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin required' using errcode='42501';
  end if;
  if not exists(select 1 from public.mentor_profiles where user_id=p_mentor_user_id) then
    raise exception 'Mentor profile not found';
  end if;
  if not exists(select 1 from public.simulation_entitlements
    where user_id=p_participant_user_id and simulation_id=p_simulation_id and status='active') then
    raise exception 'Participant does not have active access to this simulation';
  end if;
  select id into v_id
    from public.mentor_assignments
    where participant_user_id=p_participant_user_id and simulation_id=p_simulation_id
    limit 1;
  if v_id is null then
    insert into public.mentor_assignments(mentor_user_id,simulation_id,participant_user_id)
      values(p_mentor_user_id,p_simulation_id,p_participant_user_id)
      returning id into v_id;
  else
    update public.mentor_assignments
      set mentor_user_id=p_mentor_user_id
      where id=v_id;
  end if;
  return v_id;
end;$$;
revoke all on function public.admin_assign_participant_mentor(uuid,text,uuid) from public,anon;
grant execute on function public.admin_assign_participant_mentor(uuid,text,uuid) to authenticated;
