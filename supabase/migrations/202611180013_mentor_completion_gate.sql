-- Frontend code and visual deliverables must be checked by the assigned mentor.
-- Keep normalized attempt status consistent with the learner-facing workflow:
-- all submissions can be sent, but an attempt is not completed while a manual
-- review is pending. The same rule is applied when the mentor finishes review.
create or replace function public.refresh_attempt_completion_status(p_attempt_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_attempt public.simulation_attempts%rowtype;
  v_is_group boolean;
  v_task_count integer;
  v_submitted_count integer;
  v_pending_count integer;
begin
  select * into v_attempt from public.simulation_attempts where id = p_attempt_id;
  if not found or v_attempt.status = 'abandoned' then return; end if;
  select coalesce(s.definition->>'projectType', 'individual') = 'group'
    into v_is_group from public.simulations s where s.id = v_attempt.simulation_id;
  select count(*) into v_task_count from public.simulation_tasks t
  where t.simulation_id = v_attempt.simulation_id
    and (not coalesce(v_is_group, false)
      or t.definition->>'roleId' = v_attempt.role_id
      or coalesce((t.definition->>'shared')::boolean, false)
      or t.definition->'roleIds' ? v_attempt.role_id);
  select count(*) into v_submitted_count from public.simulation_submissions ss
  join public.simulation_tasks t on t.id = ss.task_id
  where ss.attempt_id = p_attempt_id
    and (not coalesce(v_is_group, false)
      or t.definition->>'roleId' = v_attempt.role_id
      or coalesce((t.definition->>'shared')::boolean, false)
      or t.definition->'roleIds' ? v_attempt.role_id);
  select count(*) into v_pending_count from public.simulation_submissions ss
  join public.simulation_tasks t on t.id = ss.task_id
  where ss.attempt_id = p_attempt_id and ss.review_status = 'pending'
    and (t.id in ('frontend-bangun', 'frontend-interaksi') or coalesce((t.definition->>'manualReview')::boolean, false)
      or exists (select 1 from jsonb_array_elements(coalesce(t.definition->'fields', '[]'::jsonb)) f where f->>'type' = 'file'));
  update public.simulation_attempts
  set status = case when v_task_count > 0 and v_submitted_count = v_task_count and v_pending_count = 0 then 'completed' else 'in_progress' end,
      completed_at = case when v_task_count > 0 and v_submitted_count = v_task_count and v_pending_count = 0 then coalesce(completed_at, now()) else null end
  where id = p_attempt_id and status <> 'abandoned';
end;
$$;
revoke all on function public.refresh_attempt_completion_status(uuid) from public, anon, authenticated;

create or replace function public.guard_attempt_completion_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'completed' and not (tg_op = 'UPDATE' and old.status = 'completed') then perform public.refresh_attempt_completion_status(new.id); end if;
  return new;
end;
$$;
revoke all on function public.guard_attempt_completion_status() from public, anon, authenticated;
drop trigger if exists guard_attempt_completion_status on public.simulation_attempts;
create trigger guard_attempt_completion_status after insert or update of status on public.simulation_attempts
for each row execute function public.guard_attempt_completion_status();

create or replace function public.refresh_attempt_after_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_attempt_completion_status(new.attempt_id);
  return new;
end;
$$;
revoke all on function public.refresh_attempt_after_review() from public, anon, authenticated;
drop trigger if exists refresh_attempt_after_review on public.simulation_submissions;
create trigger refresh_attempt_after_review after insert or update of review_status, assessment on public.simulation_submissions
for each row execute function public.refresh_attempt_after_review();

-- Mentor screens need a stable participant/team key so the UI can group rows
-- before opening an individual task review.
drop function if exists public.mentor_list_submission_reviews();
create or replace function public.mentor_list_submission_reviews()
returns table (
  submission_id uuid, attempt_id uuid, task_id text, simulation_id text,
  simulation_title text, task_title text, user_id uuid, user_email text,
  group_id uuid, group_name text, role_id text, submitted_at timestamptz,
  review_status text, manual_score integer, manual_feedback text,
  reviewed_at timestamptz, answers jsonb, rubric jsonb
)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.mentor_profiles where user_id = auth.uid()) then
    raise exception 'Mentor access required' using errcode = '42501';
  end if;
  return query
    select ss.id, ss.attempt_id, ss.task_id, s.id, s.title, t.title,
      a.user_id, u.email::text, a.group_id, g.name, a.role_id,
      ss.submitted_at, ss.review_status, ss.manual_score, ss.manual_feedback,
      ss.reviewed_at, ss.answers, coalesce(t.definition->'questions', '[]'::jsonb)
    from public.simulation_submissions ss
    join public.simulation_attempts a on a.id = ss.attempt_id
    join auth.users u on u.id = a.user_id
    join public.simulations s on s.id = a.simulation_id
    join public.simulation_tasks t on t.id = ss.task_id
    left join public.project_groups g on g.id = a.group_id
    where (t.id in ('frontend-bangun', 'frontend-interaksi') or coalesce((t.definition->>'manualReview')::boolean, false)
      or exists (select 1 from jsonb_array_elements(coalesce(t.definition->'fields', '[]'::jsonb)) f where f->>'type' = 'file'))
      and exists (select 1 from public.mentor_assignments ma where ma.mentor_user_id = auth.uid() and ma.simulation_id = a.simulation_id and (
        (ma.participant_user_id is not null and ma.participant_user_id = a.user_id)
        or (ma.group_id is not null and ma.group_id = a.group_id)
        or (ma.participant_user_id is null and ma.group_id is null)))
    order by (ss.review_status = 'pending') desc, ss.submitted_at desc;
end;
$$;
revoke all on function public.mentor_list_submission_reviews() from public, anon;
grant execute on function public.mentor_list_submission_reviews() to authenticated;
