-- Idempotent production seed for the two finalized participant programs.
-- This migration only creates delivery metadata; partners still have no account.

insert into public.workshop_batches (id, simulation_id, name, start_date, end_date, capacity, group_required, status)
values
  ('batch-frontend-01', 'frontend-developer', 'Frontend Developer · Batch 1', '2027-01-05', '2027-01-30', 20, false, 'open'),
  ('batch-frontend-02', 'frontend-developer', 'Frontend Developer · Batch 2', '2027-02-05', '2027-02-28', 20, false, 'open'),
  ('batch-backend-01', 'backend-api-team', 'Backend Engineer · Batch 1', '2027-01-05', '2027-01-30', 3, true, 'open')
on conflict (id) do update set
  name = excluded.name,
  start_date = excluded.start_date,
  end_date = excluded.end_date,
  capacity = excluded.capacity,
  group_required = excluded.group_required,
  status = excluded.status;

insert into public.workshop_sessions (id, batch_id, title, session_date, start_time, mode)
values
  ('frontend-01-orientation', 'batch-frontend-01', 'Orientasi dan briefing', '2027-01-05', '19:00', 'Online'),
  ('frontend-01-workshop', 'batch-frontend-01', 'Workshop pengerjaan simulasi', '2027-01-07', '19:00', 'Online'),
  ('frontend-01-review', 'batch-frontend-01', 'Review hasil dan umpan balik', '2027-01-14', '19:00', 'Online'),
  ('frontend-02-orientation', 'batch-frontend-02', 'Orientasi dan briefing', '2027-02-05', '19:00', 'Online'),
  ('frontend-02-workshop', 'batch-frontend-02', 'Workshop pengerjaan simulasi', '2027-02-07', '19:00', 'Online'),
  ('frontend-02-review', 'batch-frontend-02', 'Review hasil dan umpan balik', '2027-02-14', '19:00', 'Online'),
  ('backend-01-orientation', 'batch-backend-01', 'Kickoff dan pembagian role', '2027-01-05', '19:00', 'Online'),
  ('backend-01-workshop', 'batch-backend-01', 'Workshop pengerjaan proyek grup', '2027-01-07', '19:00', 'Online'),
  ('backend-01-review', 'batch-backend-01', 'Review hasil dan umpan balik', '2027-01-14', '19:00', 'Online')
on conflict (id) do update set
  batch_id = excluded.batch_id,
  title = excluded.title,
  session_date = excluded.session_date,
  start_time = excluded.start_time,
  mode = excluded.mode;
