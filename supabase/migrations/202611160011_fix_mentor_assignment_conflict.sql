-- Repair installations where the generic enrollment migration was already
-- applied but the partial unique index was missing or incompatible.
create unique index if not exists mentor_assignment_participant_unique
  on public.mentor_assignments(participant_user_id, simulation_id)
  where participant_user_id is not null;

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

-- Also repair the original Frontend-only RPC because older clients may still
-- call it when the generic RPC migration has not been deployed yet.
create or replace function public.admin_assign_frontend_mentor(
  p_participant_user_id uuid, p_mentor_user_id uuid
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
    where user_id=p_participant_user_id and simulation_id='frontend-developer' and status='active') then
    raise exception 'Participant does not have course access';
  end if;
  select id into v_id
    from public.mentor_assignments
    where participant_user_id=p_participant_user_id and simulation_id='frontend-developer'
    limit 1;
  if v_id is null then
    insert into public.mentor_assignments(mentor_user_id,simulation_id,participant_user_id)
      values(p_mentor_user_id,'frontend-developer',p_participant_user_id)
      returning id into v_id;
  else
    update public.mentor_assignments
      set mentor_user_id=p_mentor_user_id
      where id=v_id;
  end if;
  return v_id;
end;$$;
revoke all on function public.admin_assign_frontend_mentor(uuid,uuid) from public,anon;
grant execute on function public.admin_assign_frontend_mentor(uuid,uuid) to authenticated;
