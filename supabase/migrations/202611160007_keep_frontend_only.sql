-- Keep only the Frontend simulation in the catalog.
-- This is intentionally destructive for non-Frontend simulation data.
-- Run once after the catalog, group, and mentoring migrations.
begin;

-- Remove mentoring conversations and assignments before their referenced
-- simulations/groups are removed.
delete from public.mentoring_messages mm
using public.mentoring_requests mr
where mr.id = mm.request_id
  and exists (
    select 1 from public.mentor_assignments ma
    where ma.id = mr.assignment_id
      and ma.simulation_id <> 'frontend-developer'
  );

delete from public.mentoring_requests mr
using public.mentor_assignments ma
where ma.id = mr.assignment_id
  and ma.simulation_id <> 'frontend-developer';

delete from public.mentor_assignments
where simulation_id <> 'frontend-developer';

-- Remove participant work and access for deleted simulations.
delete from public.simulation_submissions ss
using public.simulation_attempts sa
where sa.id = ss.attempt_id
  and sa.simulation_id <> 'frontend-developer';

delete from public.simulation_attempts
where simulation_id <> 'frontend-developer';

delete from public.simulation_entitlements
where simulation_id <> 'frontend-developer';

-- Remove groups and group memberships for deleted simulations.
delete from public.group_members
where simulation_id <> 'frontend-developer';

delete from public.project_groups
where simulation_id <> 'frontend-developer';

delete from public.simulation_tasks
where simulation_id <> 'frontend-developer';

delete from public.simulations
where id <> 'frontend-developer';

-- Remove deleted simulation references from the JSON snapshot as well, so a
-- later login cannot restore them into the browser state.
update public.user_app_state uas
set state = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(uas.state, '{entitlements}', coalesce((
        select jsonb_agg(item.value)
        from jsonb_array_elements(coalesce(uas.state -> 'entitlements', '[]'::jsonb)) item(value)
        where item.value ->> 'simulationId' = 'frontend-developer'
      ), '[]'::jsonb), true),
      '{attempts}', coalesce((
        select jsonb_agg(item.value)
        from jsonb_array_elements(coalesce(uas.state -> 'attempts', '[]'::jsonb)) item(value)
        where item.value ->> 'simulationId' = 'frontend-developer'
      ), '[]'::jsonb), true),
      '{orders}', coalesce((
        select jsonb_agg(item.value)
        from jsonb_array_elements(coalesce(uas.state -> 'orders', '[]'::jsonb)) item(value)
        where item.value ->> 'simulationId' = 'frontend-developer'
      ), '[]'::jsonb), true),
      '{groups}', coalesce((
        select jsonb_agg(item.value)
        from jsonb_array_elements(coalesce(uas.state -> 'groups', '[]'::jsonb)) item(value)
        where item.value ->> 'simulationId' = 'frontend-developer'
      ), '[]'::jsonb), true),
  updated_at = now()
where uas.state is not null;

commit;
