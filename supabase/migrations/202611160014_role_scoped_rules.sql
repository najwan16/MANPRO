-- Reapply group sync so shared tasks count for every participating role.
-- Preserve the original attempt lifecycle while requiring authoritative group membership.
create or replace function public.sync_my_simulation_state(p_state jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_entitlement jsonb;
  v_attempt jsonb;
  v_final jsonb;
  v_task record;
  v_attempt_id uuid;
  v_simulation_id text;
  v_submitted_count integer;
  v_task_count integer;
  v_requested_status text;
  v_group_id uuid;
  v_role_id text;
  v_is_group boolean;
begin
  if v_user_id is null or v_email = '' then
    raise exception 'Authentication required';
  end if;
  if lower(coalesce(p_state #>> '{user,email}', '')) <> v_email then
    raise exception 'State owner does not match the authenticated user';
  end if;

  insert into public.user_app_state(user_id, state, updated_at)
  values (v_user_id, p_state, now())
  on conflict (user_id) do update set state = excluded.state, updated_at = excluded.updated_at;

  -- This is still a demo checkout flow. Real access must be granted by a
  -- verified payment webhook.
  for v_entitlement in
    select value from jsonb_array_elements(coalesce(p_state -> 'entitlements', '[]'::jsonb)) as items(value)
  loop
    if lower(coalesce(v_entitlement ->> 'userEmail', '')) = v_email
       and exists (
         select 1 from public.simulations s
         where s.id = v_entitlement ->> 'simulationId' and s.status = 'ready'
       ) then
      insert into public.simulation_entitlements(user_id, simulation_id, status)
      values (v_user_id, v_entitlement ->> 'simulationId', 'active')
      on conflict (user_id, simulation_id) do update set status = 'active';
    end if;
  end loop;

  for v_attempt in
    select value from jsonb_array_elements(coalesce(p_state -> 'attempts', '[]'::jsonb)) as items(value)
  loop
    if lower(coalesce(v_attempt ->> 'owner', '')) <> v_email
       or coalesce(v_attempt ->> 'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      continue;
    end if;

    v_attempt_id := (v_attempt ->> 'id')::uuid;
    v_simulation_id := v_attempt ->> 'simulationId';
    v_requested_status := coalesce(v_attempt ->> 'status', 'in_progress');
    select coalesce(s.definition->>'projectType','individual') = 'group' into v_is_group
      from public.simulations s where s.id = v_simulation_id;
    v_group_id := null;
    v_role_id := null;
    if coalesce(v_is_group,false) then
      select m.group_id, m.role_id into v_group_id, v_role_id
        from public.group_members m join public.project_groups g on g.id=m.group_id
        where m.user_id=v_user_id and m.simulation_id=v_simulation_id and g.status='active';
      if v_group_id is null then raise exception 'Active group membership required' using errcode='42501'; end if;
      if coalesce(v_attempt->>'groupId','') <> v_group_id::text or coalesce(v_attempt->>'roleId','') <> v_role_id then
        raise exception 'Attempt group or role does not match membership' using errcode='42501';
      end if;
    elsif v_attempt->>'groupId' is not null or v_attempt->>'roleId' is not null then
      raise exception 'Individual attempt cannot contain a group role';
    end if;
    if not exists (
      select 1 from public.simulation_entitlements e
      where e.user_id = v_user_id and e.simulation_id = v_simulation_id and e.status = 'active'
    ) then
      continue;
    end if;
    if exists (select 1 from public.simulation_attempts a where a.id = v_attempt_id and a.user_id <> v_user_id) then
      raise exception 'Attempt ID belongs to another user';
    end if;

    if v_requested_status = 'abandoned' then
      insert into public.simulation_attempts(id, user_id, simulation_id, group_id, role_id, status, started_at, completed_at)
      values (v_attempt_id, v_user_id, v_simulation_id, v_group_id, v_role_id, 'abandoned', coalesce((v_attempt ->> 'createdAt')::timestamptz, now()), null)
      on conflict (id) do update set simulation_id = excluded.simulation_id, status = 'abandoned', completed_at = null;
      delete from public.simulation_submissions where attempt_id = v_attempt_id;
      continue;
    end if;

    if v_requested_status = 'in_progress' then
      -- Clear stale active rows first, so the partial unique index stays valid
      -- even when an older browser snapshot contains multiple active attempts.
      update public.simulation_attempts
      set status = 'abandoned', completed_at = null
      where user_id = v_user_id and simulation_id = v_simulation_id
        and status = 'in_progress' and id <> v_attempt_id;
    end if;

    insert into public.simulation_attempts(id, user_id, simulation_id, group_id, role_id, status, started_at, completed_at)
    values (
      v_attempt_id, v_user_id, v_simulation_id, v_group_id, v_role_id,
      case when v_requested_status = 'completed' then 'completed' else 'in_progress' end,
      coalesce((v_attempt ->> 'createdAt')::timestamptz, now()), null
    )
    on conflict (id) do update set
      simulation_id = excluded.simulation_id,
      group_id = excluded.group_id,
      role_id = excluded.role_id,
      status = excluded.status,
      completed_at = null;

    v_submitted_count := 0;
    for v_task in
      select t.id, row_number() over (order by t.sequence) as sequence from public.simulation_tasks t
      where t.simulation_id = v_simulation_id
        and (not coalesce(v_is_group,false) or (t.definition->>'roleId' = v_role_id or coalesce((t.definition->>'shared')::boolean, false) or t.definition->'roleIds' ? v_role_id))
      order by t.sequence
    loop
      v_final := v_attempt #> array['tasks', v_task.id, 'final'];
      if v_final is null or v_final = 'null'::jsonb then
        continue;
      end if;
      if v_task.sequence <> v_submitted_count + 1 then
        raise exception 'Tasks must be submitted in sequence';
      end if;
      insert into public.simulation_submissions(attempt_id, task_id, group_id, role_id, answers, score, assessment, submitted_at)
      values (
        v_attempt_id,
        v_task.id,
        v_group_id,
        v_role_id,
        coalesce(v_final -> 'answers', '{}'::jsonb),
        nullif(v_final #>> '{assessment,score}', '')::integer,
        v_final -> 'assessment',
        coalesce((v_final ->> 'submittedAt')::timestamptz, now())
      )
      on conflict (attempt_id, task_id) do update set
        answers = excluded.answers,
        score = excluded.score,
        assessment = excluded.assessment,
        submitted_at = excluded.submitted_at;
      v_submitted_count := v_submitted_count + 1;
    end loop;

    select count(*) into v_task_count from public.simulation_tasks
      where simulation_id = v_simulation_id and (not coalesce(v_is_group,false) or definition->>'roleId' = v_role_id or coalesce((definition->>'shared')::boolean, false) or definition->'roleIds' ? v_role_id);
    update public.simulation_attempts
    set status = case
          when v_task_count > 0 and v_submitted_count = v_task_count then 'completed'
          else 'in_progress'
        end,
        completed_at = case
          when v_task_count > 0 and v_submitted_count = v_task_count then now()
          else null
        end
    where id = v_attempt_id and user_id = v_user_id;
  end loop;
end;
$$;

revoke all on function public.sync_my_simulation_state(jsonb) from public, anon;
grant execute on function public.sync_my_simulation_state(jsonb) to authenticated;


-- Validate company mentors against the simulation company.
create or replace function public.admin_assign_participant_mentor(
  p_participant_user_id uuid, p_simulation_id text, p_mentor_user_id uuid
)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_source text; v_mentor_company text; v_simulation_company text;
begin
  if not public.is_current_user_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  select source, company_id into v_source, v_mentor_company from public.mentor_profiles where user_id=p_mentor_user_id;
  if not found then raise exception 'Mentor profile not found'; end if;
  select company_id into v_simulation_company from public.simulations where id=p_simulation_id and status <> 'archived';
  if not found then raise exception 'Simulation not found'; end if;
  if v_source = 'company' and v_mentor_company is distinct from v_simulation_company then raise exception 'Company mentor must belong to the simulation company'; end if;
  if not exists(select 1 from public.simulation_entitlements where user_id=p_participant_user_id and simulation_id=p_simulation_id and status='active') then raise exception 'Participant does not have active access to this simulation'; end if;
  select id into v_id from public.mentor_assignments where participant_user_id=p_participant_user_id and simulation_id=p_simulation_id limit 1;
  if v_id is null then
    insert into public.mentor_assignments(mentor_user_id,simulation_id,participant_user_id) values(p_mentor_user_id,p_simulation_id,p_participant_user_id) returning id into v_id;
  else
    update public.mentor_assignments set mentor_user_id=p_mentor_user_id where id=v_id;
  end if;
  return v_id;
end;$$;
revoke all on function public.admin_assign_participant_mentor(uuid,text,uuid) from public,anon;
grant execute on function public.admin_assign_participant_mentor(uuid,text,uuid) to authenticated;
