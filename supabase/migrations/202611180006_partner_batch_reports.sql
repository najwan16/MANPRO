-- Internal batch reports prepared by admin and shared with partners outside the app.
create table if not exists public.partner_reports (
  id uuid primary key default gen_random_uuid(),
  batch_id text not null references public.workshop_batches(id) on delete cascade,
  generated_by uuid not null references auth.users(id),
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.partner_reports enable row level security;
drop policy if exists "admins read partner reports" on public.partner_reports;
create policy "admins read partner reports" on public.partner_reports for select using (public.is_current_user_admin());
revoke all on public.partner_reports from anon, authenticated;
grant select on public.partner_reports to authenticated;

create or replace function public.admin_generate_batch_report(p_batch_id text)
returns public.partner_reports
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_batch public.workshop_batches;
  v_simulation public.simulations;
  v_report public.partner_reports;
  v_summary jsonb;
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  select * into v_batch from public.workshop_batches where id = p_batch_id;
  if not found then raise exception 'Batch tidak ditemukan'; end if;
  select * into v_simulation from public.simulations where id = v_batch.simulation_id;
  select jsonb_build_object(
    'batch', jsonb_build_object('id', v_batch.id, 'name', v_batch.name, 'simulationId', v_batch.simulation_id, 'startDate', v_batch.start_date, 'endDate', v_batch.end_date, 'capacity', v_batch.capacity),
    'summary', jsonb_build_object(
      'registered', (select count(*) from public.workshop_registrations r where r.batch_id = v_batch.id and r.status = 'approved'),
      'completed', (select count(distinct a.user_id) from public.simulation_attempts a join public.workshop_registrations r on r.user_id = a.user_id and r.batch_id = v_batch.id and r.status = 'approved' where a.simulation_id = v_batch.simulation_id and a.status = 'completed'),
      'averageScore', (select round(avg(s.score)::numeric, 1) from public.simulation_submissions s join public.simulation_attempts a on a.id = s.attempt_id join public.workshop_registrations r on r.user_id = a.user_id and r.batch_id = v_batch.id and r.status = 'approved' where a.simulation_id = v_batch.simulation_id and s.score is not null),
      'attendanceRecorded', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id),
      'attendancePresent', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id and wa.status in ('present','late'))
    ),
    'participants', coalesce((select jsonb_agg(jsonb_build_object(
      'userId', r.user_id, 'name', coalesce(u.raw_user_meta_data->>'full_name', u.email), 'email', u.email,
      'status', r.status, 'registeredAt', r.created_at,
      'submissions', (select count(*) from public.simulation_submissions ss join public.simulation_attempts aa on aa.id = ss.attempt_id where aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id),
      'completed', exists(select 1 from public.simulation_attempts aa where aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id and aa.status = 'completed'),
      'averageScore', (select round(avg(ss.score)::numeric, 1) from public.simulation_submissions ss join public.simulation_attempts aa on aa.id = ss.attempt_id where aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id and ss.score is not null),
      'attendance', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id and wa.user_id = r.user_id and wa.status in ('present','late'))
    ) order by u.email) from public.workshop_registrations r join auth.users u on u.id = r.user_id where r.batch_id = v_batch.id and r.status = 'approved'), '[]'::jsonb)
  ) into v_summary;
  insert into public.partner_reports(batch_id, generated_by, summary) values (v_batch.id, v_user_id, v_summary) returning * into v_report;
  return v_report;
end;
$$;

create or replace function public.admin_list_batch_reports()
returns setof public.partner_reports
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  return query select * from public.partner_reports order by created_at desc;
end;
$$;

revoke execute on function public.admin_generate_batch_report(text) from public, anon, authenticated;
grant execute on function public.admin_generate_batch_report(text) to authenticated;
revoke execute on function public.admin_list_batch_reports() from public, anon, authenticated;
grant execute on function public.admin_list_batch_reports() to authenticated;
