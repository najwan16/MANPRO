-- Fix the mentor review RPC error caused by the output column user_id
-- colliding with mentor_profiles.user_id inside PL/pgSQL.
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
  if not exists (select 1 from public.mentor_profiles mp where mp.user_id = auth.uid()) then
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
    where (t.id in ('frontend-bangun', 'frontend-interaksi')
      or coalesce((t.definition->>'manualReview')::boolean, false)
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

-- Add explicit outcome fields to the partner-facing batch export. The partner
-- still receives a file from the admin; no institution account is introduced.
create or replace function public.admin_generate_batch_report(p_batch_id text)
returns public.partner_reports
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_batch public.workshop_batches;
  v_report public.partner_reports;
  v_summary jsonb;
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  select * into v_batch from public.workshop_batches b where b.id = p_batch_id;
  if not found then raise exception 'Batch tidak ditemukan'; end if;
  select jsonb_build_object(
    'batch', jsonb_build_object('id', v_batch.id, 'name', v_batch.name, 'simulationId', v_batch.simulation_id, 'startDate', v_batch.start_date, 'endDate', v_batch.end_date, 'capacity', v_batch.capacity),
    'summary', jsonb_build_object(
      'registered', (select count(*) from public.workshop_registrations r where r.batch_id = v_batch.id and r.status = 'approved'),
      'completed', (select count(*) from public.simulation_attempts a where a.batch_id = v_batch.id and a.simulation_id = v_batch.simulation_id and a.status = 'completed'),
      'pendingReview', (select count(*) from public.simulation_submissions ss join public.simulation_attempts a on a.id = ss.attempt_id where a.batch_id = v_batch.id and a.simulation_id = v_batch.simulation_id and ss.review_status = 'pending'),
      'averageScore', (select round(avg(ss.score)::numeric, 1) from public.simulation_submissions ss join public.simulation_attempts a on a.id = ss.attempt_id where a.batch_id = v_batch.id and a.simulation_id = v_batch.simulation_id and ss.score is not null),
      'attendanceRecorded', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id),
      'attendancePresent', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id and wa.status in ('present','late'))
    ),
    'participants', coalesce((select jsonb_agg(jsonb_build_object(
      'userId', r.user_id,
      'name', coalesce(u.raw_user_meta_data->>'full_name', u.email),
      'email', u.email,
      'institution', coalesce(u.raw_user_meta_data->>'institution', ''),
      'status', r.status,
      'registeredAt', r.created_at,
      'submissions', (select count(*) from public.simulation_submissions ss join public.simulation_attempts aa on aa.id = ss.attempt_id where aa.batch_id = v_batch.id and aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id),
      'taskCount', (select count(*) from public.simulation_tasks t where t.simulation_id = v_batch.simulation_id),
      'pendingReview', (select count(*) from public.simulation_submissions ss join public.simulation_attempts aa on aa.id = ss.attempt_id where aa.batch_id = v_batch.id and aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id and ss.review_status = 'pending'),
      'completed', exists(select 1 from public.simulation_attempts aa where aa.batch_id = v_batch.id and aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id and aa.status = 'completed'),
      'averageScore', (select round(avg(ss.score)::numeric, 1) from public.simulation_submissions ss join public.simulation_attempts aa on aa.id = ss.attempt_id where aa.batch_id = v_batch.id and aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id and ss.score is not null),
      'attendance', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id and wa.user_id = r.user_id and wa.status in ('present','late'))
    ) order by u.email) from public.workshop_registrations r join auth.users u on u.id = r.user_id where r.batch_id = v_batch.id and r.status = 'approved'), '[]'::jsonb)
  ) into v_summary;
  insert into public.partner_reports(batch_id, generated_by, summary) values (v_batch.id, v_user_id, v_summary) returning * into v_report;
  return v_report;
end;
$$;
revoke all on function public.admin_generate_batch_report(text) from public, anon, authenticated;
grant execute on function public.admin_generate_batch_report(text) to authenticated;
