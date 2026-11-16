-- Give mentors a scoped progress view for the participants they supervise.
-- The function avoids exposing attempts or submissions through broad table RLS.
create or replace function public.mentor_list_participant_progress()
returns table (
  assignment_id uuid,
  participant_user_id uuid,
  participant_email text,
  simulation_id text,
  simulation_title text,
  attempt_id uuid,
  attempt_status text,
  total_tasks bigint,
  completed_tasks bigint,
  last_activity timestamptz
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.mentor_profiles where user_id = auth.uid()) then
    raise exception 'Mentor access required' using errcode = '42501';
  end if;
  return query
    select ma.id,
      a.user_id,
      u.email::text,
      s.id,
      s.title,
      a.id,
      a.status,
      count(distinct t.id),
      count(distinct ss.task_id),
      coalesce(max(ss.submitted_at), a.started_at)
    from public.mentor_assignments ma
    join public.simulations s on s.id = ma.simulation_id
    left join public.simulation_attempts a on a.simulation_id = ma.simulation_id
      and a.status <> 'abandoned'
      and (
        (ma.participant_user_id is not null and a.user_id = ma.participant_user_id)
        or (ma.group_id is not null and a.group_id = ma.group_id)
        or (ma.participant_user_id is null and ma.group_id is null and exists (
          select 1 from public.simulation_entitlements e
          where e.user_id = a.user_id and e.simulation_id = ma.simulation_id and e.status = 'active'
        ))
      )
    left join auth.users u on u.id = a.user_id
    left join public.simulation_tasks t on t.simulation_id = ma.simulation_id
    left join public.simulation_submissions ss on ss.attempt_id = a.id and ss.task_id = t.id
    where ma.mentor_user_id = auth.uid()
    group by ma.id, a.user_id, u.email, s.id, s.title, a.id, a.status, a.started_at
    order by coalesce(max(ss.submitted_at), a.started_at) desc nulls last, u.email;
end;
$$;

revoke all on function public.mentor_list_participant_progress() from public, anon;
grant execute on function public.mentor_list_participant_progress() to authenticated;
