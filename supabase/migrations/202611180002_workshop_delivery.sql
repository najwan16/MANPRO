-- Final workshop delivery layer for the SiMagang MVP.
-- Partners remain external collaborators; only admins, mentors, and participants
-- use the application.

alter table public.workshop_registrations
  add column if not exists rejection_reason text;

alter table public.workshop_registrations
  alter column status set default 'pending';

create table if not exists public.workshop_sessions (
  id text primary key,
  batch_id text not null references public.workshop_batches(id) on delete cascade,
  title text not null,
  session_date date not null,
  start_time time not null,
  mode text not null default 'Online',
  meeting_url text,
  mentor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.workshop_attendance (
  id uuid primary key default gen_random_uuid(),
  session_id text not null references public.workshop_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('present','late','excused','absent')),
  note text,
  recorded_by uuid references auth.users(id) on delete set null,
  recorded_at timestamptz not null default now(),
  unique (session_id, user_id)
);

create index if not exists workshop_sessions_batch_idx on public.workshop_sessions(batch_id, session_date, start_time);
create index if not exists workshop_attendance_user_idx on public.workshop_attendance(user_id, recorded_at desc);

alter table public.workshop_sessions enable row level security;
alter table public.workshop_attendance enable row level security;

drop policy if exists "participants read assigned sessions" on public.workshop_sessions;
create policy "participants read assigned sessions" on public.workshop_sessions for select using (
  exists (
    select 1 from public.workshop_registrations r
    where r.batch_id = workshop_sessions.batch_id and r.user_id = auth.uid() and r.status = 'approved'
  )
  or public.is_current_user_admin()
);

drop policy if exists "participants read own attendance" on public.workshop_attendance;
create policy "participants read own attendance" on public.workshop_attendance for select using (
  user_id = auth.uid() or public.is_current_user_admin()
);

revoke all on public.workshop_sessions from anon, authenticated;
revoke all on public.workshop_attendance from anon, authenticated;
grant select on public.workshop_sessions to authenticated;
grant select on public.workshop_attendance to authenticated;

create or replace function public.register_for_workshop(p_simulation_id text, p_batch_id text)
returns public.workshop_registrations
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_batch public.workshop_batches;
  v_registration public.workshop_registrations;
  v_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_batch from public.workshop_batches
    where id = p_batch_id and simulation_id = p_simulation_id and status = 'open' for update;
  if not found then raise exception 'Batch tidak tersedia'; end if;
  if exists (select 1 from public.workshop_registrations where user_id = v_user_id and batch_id = p_batch_id and status in ('pending','approved')) then
    raise exception 'Kamu sudah mendaftar pada batch ini';
  end if;
  select count(*) into v_count from public.workshop_registrations where batch_id = p_batch_id and status in ('pending','approved');
  if v_count >= v_batch.capacity then raise exception 'Batch sudah penuh'; end if;
  insert into public.workshop_registrations(batch_id, user_id, status)
    values (p_batch_id, v_user_id, 'pending') returning * into v_registration;
  return v_registration;
end;
$$;

create or replace function public.admin_list_workshop_registrations()
returns table (id uuid, batch_id text, simulation_id text, batch_name text, user_id uuid, participant_name text, participant_email text, status text, rejection_reason text, created_at timestamptz)
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  return query
    select r.id, r.batch_id, b.simulation_id, b.name, r.user_id,
      coalesce(u.raw_user_meta_data->>'full_name', u.email), u.email::text,
      r.status, r.rejection_reason, r.created_at
    from public.workshop_registrations r
    join public.workshop_batches b on b.id = r.batch_id
    join auth.users u on u.id = r.user_id
    order by r.created_at desc;
end;
$$;

create or replace function public.admin_review_workshop_registration(p_registration_id uuid, p_decision text, p_reason text default null)
returns public.workshop_registrations
language plpgsql security definer set search_path = public
as $$
declare v_registration public.workshop_registrations;
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Invalid registration decision'; end if;
  update public.workshop_registrations
    set status = p_decision, approved_at = case when p_decision = 'approved' then now() else null end,
        rejection_reason = case when p_decision = 'rejected' then nullif(trim(p_reason), '') else null end
    where id = p_registration_id and status = 'pending'
    returning * into v_registration;
  if not found then raise exception 'Pendaftaran tidak lagi menunggu verifikasi'; end if;
  if p_decision = 'approved' then
    insert into public.simulation_entitlements(user_id, simulation_id, status)
      select v_registration.user_id, b.simulation_id, 'active' from public.workshop_batches b where b.id = v_registration.batch_id
      on conflict (user_id, simulation_id) do update set status = 'active';
  end if;
  return v_registration;
end;
$$;

create or replace function public.mentor_record_workshop_attendance(p_session_id text, p_user_id uuid, p_status text, p_note text default null)
returns public.workshop_attendance
language plpgsql security definer set search_path = public
as $$
declare v_row public.workshop_attendance;
begin
  if not exists (select 1 from public.mentor_profiles where user_id = auth.uid()) and not public.is_current_user_admin() then raise exception 'Mentor access required'; end if;
  if p_status not in ('present','late','excused','absent') then raise exception 'Invalid attendance status'; end if;
  insert into public.workshop_attendance(session_id, user_id, status, note, recorded_by)
    values (p_session_id, p_user_id, p_status, nullif(trim(p_note), ''), auth.uid())
    on conflict (session_id, user_id) do update set status = excluded.status, note = excluded.note, recorded_by = excluded.recorded_by, recorded_at = now()
    returning * into v_row;
  return v_row;
end;
$$;

revoke execute on function public.register_for_workshop(text,text) from public, anon;
grant execute on function public.register_for_workshop(text,text) to authenticated;
revoke execute on function public.admin_list_workshop_registrations() from public, anon, authenticated;
grant execute on function public.admin_list_workshop_registrations() to authenticated;
revoke execute on function public.admin_review_workshop_registration(uuid,text,text) from public, anon, authenticated;
grant execute on function public.admin_review_workshop_registration(uuid,text,text) to authenticated;
revoke execute on function public.mentor_record_workshop_attendance(text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.mentor_record_workshop_attendance(text,uuid,text,text) to authenticated;

