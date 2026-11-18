-- Bind attempts to the workshop batch that granted access.
-- Legacy attempts without a workshop registration remain valid, but are not
-- included in partner batch reports.
alter table public.simulation_attempts
  add column if not exists batch_id text references public.workshop_batches(id) on delete set null;

create index if not exists simulation_attempts_batch_idx
  on public.simulation_attempts(batch_id, user_id, simulation_id);

create or replace function public.assign_attempt_batch()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_batch_id text;
begin
  if new.batch_id is null then
    select r.batch_id into v_batch_id
    from public.workshop_registrations r
    join public.workshop_batches b on b.id = r.batch_id
    where r.user_id = new.user_id
      and b.simulation_id = new.simulation_id
      and r.status = 'approved'
    order by r.approved_at desc nulls last, r.created_at desc
    limit 1;
    new.batch_id := v_batch_id;
  end if;

  if new.batch_id is not null and not exists (
    select 1
    from public.workshop_registrations r
    join public.workshop_batches b on b.id = r.batch_id
    where r.batch_id = new.batch_id
      and r.user_id = new.user_id
      and b.simulation_id = new.simulation_id
      and r.status = 'approved'
  ) then
    raise exception 'Approved workshop registration required for this batch';
  end if;
  return new;
end;
$$;

drop trigger if exists simulation_attempts_assign_batch on public.simulation_attempts;
create trigger simulation_attempts_assign_batch
before insert or update of user_id, simulation_id, batch_id
on public.simulation_attempts
for each row execute function public.assign_attempt_batch();

update public.simulation_attempts a
set batch_id = r.batch_id
from public.workshop_registrations r
join public.workshop_batches b on b.id = r.batch_id
where a.batch_id is null
  and r.user_id = a.user_id
  and b.simulation_id = a.simulation_id
  and r.status = 'approved'
  and r.approved_at = (
    select max(r2.approved_at)
    from public.workshop_registrations r2
    join public.workshop_batches b2 on b2.id = r2.batch_id
    where r2.user_id = a.user_id
      and b2.simulation_id = a.simulation_id
      and r2.status = 'approved'
  );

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
  select * into v_batch from public.workshop_batches where id = p_batch_id;
  if not found then raise exception 'Batch tidak ditemukan'; end if;
  select jsonb_build_object(
    'batch', jsonb_build_object('id', v_batch.id, 'name', v_batch.name, 'simulationId', v_batch.simulation_id, 'startDate', v_batch.start_date, 'endDate', v_batch.end_date, 'capacity', v_batch.capacity),
    'summary', jsonb_build_object(
      'registered', (select count(*) from public.workshop_registrations r where r.batch_id = v_batch.id and r.status = 'approved'),
      'completed', (select count(distinct a.user_id) from public.simulation_attempts a where a.batch_id = v_batch.id and a.simulation_id = v_batch.simulation_id and a.status = 'completed'),
      'averageScore', (select round(avg(s.score)::numeric, 1) from public.simulation_submissions s join public.simulation_attempts a on a.id = s.attempt_id where a.batch_id = v_batch.id and a.simulation_id = v_batch.simulation_id and s.score is not null),
      'attendanceRecorded', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id),
      'attendancePresent', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id and wa.status in ('present','late'))
    ),
    'participants', coalesce((select jsonb_agg(jsonb_build_object(
      'userId', r.user_id, 'name', coalesce(u.raw_user_meta_data->>'full_name', u.email), 'email', u.email,
      'status', r.status, 'registeredAt', r.created_at,
      'submissions', (select count(*) from public.simulation_submissions ss join public.simulation_attempts aa on aa.id = ss.attempt_id where aa.batch_id = v_batch.id and aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id),
      'completed', exists(select 1 from public.simulation_attempts aa where aa.batch_id = v_batch.id and aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id and aa.status = 'completed'),
      'averageScore', (select round(avg(ss.score)::numeric, 1) from public.simulation_submissions ss join public.simulation_attempts aa on aa.id = ss.attempt_id where aa.batch_id = v_batch.id and aa.user_id = r.user_id and aa.simulation_id = v_batch.simulation_id and ss.score is not null),
      'attendance', (select count(*) from public.workshop_attendance wa join public.workshop_sessions ws on ws.id = wa.session_id where ws.batch_id = v_batch.id and wa.user_id = r.user_id and wa.status in ('present','late'))
    ) order by u.email) from public.workshop_registrations r join auth.users u on u.id = r.user_id where r.batch_id = v_batch.id and r.status = 'approved'), '[]'::jsonb)
  ) into v_summary;
  insert into public.partner_reports(batch_id, generated_by, summary) values (v_batch.id, v_user_id, v_summary) returning * into v_report;
  return v_report;
end;
$$;

revoke execute on function public.admin_generate_batch_report(text) from public, anon, authenticated;
grant execute on function public.admin_generate_batch_report(text) to authenticated;
