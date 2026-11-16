-- Shared artifacts reference an existing submission. They never copy or expose
-- the original private submission to users outside the project group.
create table if not exists public.group_shared_artifacts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.project_groups(id) on delete cascade,
  source_submission_id uuid not null references public.simulation_submissions(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  owner_role_id text,
  title text not null check (char_length(title) between 1 and 180),
  artifact_type text not null default 'submission',
  storage_path text,
  visibility text not null default 'group' check (visibility = 'group'),
  shared_at timestamptz not null default now(),
  unique (group_id, source_submission_id)
);

alter table public.group_shared_artifacts enable row level security;
drop policy if exists "group members read shared artifacts" on public.group_shared_artifacts;
create policy "group members read shared artifacts" on public.group_shared_artifacts for select to authenticated
  using (public.is_project_group_member(group_id) or public.is_current_user_admin());
grant select on public.group_shared_artifacts to authenticated;
revoke insert, update, delete on public.group_shared_artifacts from authenticated, anon;

create or replace function public.share_group_artifact(p_submission_id uuid, p_title text, p_artifact_type text default 'submission', p_storage_path text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_submission public.simulation_submissions%rowtype; v_attempt public.simulation_attempts%rowtype; v_id uuid;
begin
  select * into v_submission from public.simulation_submissions where id=p_submission_id;
  if not found then raise exception 'Submission not found'; end if;
  select * into v_attempt from public.simulation_attempts where id=v_submission.attempt_id;
  if not found or v_attempt.user_id <> auth.uid() then raise exception 'Only the submission owner can share this artifact' using errcode='42501'; end if;
  if v_attempt.group_id is null or not public.is_project_group_member(v_attempt.group_id) then raise exception 'Active group membership required' using errcode='42501'; end if;
  insert into public.group_shared_artifacts(group_id,source_submission_id,owner_user_id,owner_role_id,title,artifact_type,storage_path)
  values(v_attempt.group_id,p_submission_id,auth.uid(),v_attempt.role_id,btrim(p_title),coalesce(nullif(btrim(p_artifact_type),''),'submission'),p_storage_path)
  on conflict (group_id,source_submission_id) do update set title=excluded.title, artifact_type=excluded.artifact_type, storage_path=excluded.storage_path
  returning id into v_id;
  return v_id;
end;$$;
revoke all on function public.share_group_artifact(uuid,text,text,text) from public,anon;
grant execute on function public.share_group_artifact(uuid,text,text,text) to authenticated;

create or replace function public.unshare_group_artifact(p_artifact_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  delete from public.group_shared_artifacts where id=p_artifact_id and (owner_user_id=auth.uid() or public.is_current_user_admin());
  if not found then raise exception 'Artifact not found or not owned by this user' using errcode='42501'; end if;
end;$$;
revoke all on function public.unshare_group_artifact(uuid) from public,anon;
grant execute on function public.unshare_group_artifact(uuid) to authenticated;

-- Keep the group summary in sync with the same shared-task rules used by the
-- submission sync function. Without this replacement, a shared task is shown
-- in the workspace but is missing from the member's total progress in SQL.
create or replace function public.my_project_groups()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',g.id,'simulationId',g.simulation_id,'name',g.name,'inviteCode',g.invite_code,
    'status',g.status,'ownerIsSelf',g.owner_user_id=auth.uid(),
    'members',(select coalesce(jsonb_agg(jsonb_build_object(
      'isSelf',m.user_id=auth.uid(),'name',coalesce(u.raw_user_meta_data->>'full_name','Peserta'),
      'roleId',m.role_id,'joinedAt',m.joined_at,
      'completed',(select count(*) from public.simulation_submissions ss join public.simulation_attempts a on a.id=ss.attempt_id where a.user_id=m.user_id and a.group_id=g.id and a.status <> 'abandoned'),
      'total',(select count(*) from public.simulation_tasks t where t.simulation_id=g.simulation_id and (t.definition->>'roleId'=m.role_id or coalesce((t.definition->>'shared')::boolean,false) or t.definition->'roleIds' ? m.role_id))
      ) order by m.joined_at),'[]'::jsonb)
      from public.group_members m join auth.users u on u.id=m.user_id where m.group_id=g.id)
  )),'[]'::jsonb)
  from public.project_groups g join public.group_members mine on mine.group_id=g.id and mine.user_id=auth.uid();
$$;
revoke all on function public.my_project_groups() from public, anon;
grant execute on function public.my_project_groups() to authenticated;

drop policy if exists "group members read shared submission files" on storage.objects;
create policy "group members read shared submission files" on storage.objects for select to authenticated using (
  bucket_id = 'simulation-submissions'
  and exists (
    select 1 from public.group_shared_artifacts a
    where a.storage_path = name and public.is_project_group_member(a.group_id)
  )
);

-- Allow shared tasks and role-scoped tasks to be published while retaining
-- the requirement that every selectable role has at least one own task.
create or replace function public.validate_group_publication()
returns trigger language plpgsql set search_path='' as $$
declare v_role jsonb; v_task jsonb; v_dep jsonb; v_roles jsonb := coalesce(new.definition->'roles','[]'::jsonb); v_tasks jsonb := coalesce(new.definition->'projectTasks','[]'::jsonb); v_ids text[] := '{}'; v_capacity int := 0;
begin
  if new.status <> 'ready' or coalesce(new.definition->>'projectType','individual') <> 'group' then return new; end if;
  if jsonb_typeof(v_roles) <> 'array' or jsonb_array_length(v_roles)=0 or jsonb_typeof(v_tasks) <> 'array' or jsonb_array_length(v_tasks)=0 then raise exception 'Group publication requires roles and tasks'; end if;
  for v_role in select value from jsonb_array_elements(v_roles) loop
    if coalesce(v_role->>'id','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or v_role->>'id'=any(v_ids) or trim(coalesce(v_role->>'name',''))='' or trim(coalesce(v_role->>'description',''))='' or coalesce(v_role->>'capacity','') !~ '^[0-9]+$' or (v_role->>'capacity')::int < 1 then raise exception 'Invalid group role'; end if;
    v_ids := array_append(v_ids,v_role->>'id'); v_capacity := v_capacity+(v_role->>'capacity')::int;
  end loop;
  if coalesce(new.definition->>'maxMembers','') !~ '^[0-9]+$' or (new.definition->>'maxMembers')::int not between 1 and v_capacity then raise exception 'Invalid group member limit'; end if;
  for v_task in select value from jsonb_array_elements(v_tasks) loop
    if not coalesce((v_task->>'shared')::boolean,false) and not (v_task->>'roleId'=any(v_ids)) then raise exception 'Every group task requires a valid role or shared flag'; end if;
    for v_dep in select value from jsonb_array_elements(coalesce(v_task->'sharedDependencies','[]'::jsonb)) loop
      if not (v_dep->>'roleId'=any(v_ids)) or trim(coalesce(v_dep->>'fallback',''))='' then raise exception 'Cross-role dependency requires an admin fallback'; end if;
    end loop;
  end loop;
  for v_role in select value from jsonb_array_elements(v_roles) loop
    if not exists(select 1 from jsonb_array_elements(v_tasks) as task(value) where task.value->>'roleId'=v_role->>'id' or coalesce((task.value->'roleIds') ? (v_role->>'id'),false)) then raise exception 'Every group role requires at least one task'; end if;
  end loop;
  return new;
end;$$;
drop trigger if exists validate_group_publication on public.simulations;
create trigger validate_group_publication before insert or update of status,definition on public.simulations for each row execute function public.validate_group_publication();
