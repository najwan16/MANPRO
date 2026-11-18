-- Admin read/write access for workshop scheduling and participant schedule reads.

drop policy if exists "admins read all workshop batches" on public.workshop_batches;
create policy "admins read all workshop batches" on public.workshop_batches for select using (
  public.is_current_user_admin()
);

create or replace function public.admin_save_workshop_batch(
  p_id text,
  p_simulation_id text,
  p_name text,
  p_start_date date,
  p_end_date date,
  p_capacity integer,
  p_group_required boolean default false,
  p_status text default 'open'
)
returns public.workshop_batches
language plpgsql security definer set search_path = public
as $$
declare v_batch public.workshop_batches;
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  if p_status not in ('draft','open','closed','completed') then raise exception 'Invalid batch status'; end if;
  if p_capacity < 1 then raise exception 'Capacity must be positive'; end if;
  insert into public.workshop_batches(id, simulation_id, name, start_date, end_date, capacity, group_required, status)
    values (p_id, p_simulation_id, trim(p_name), p_start_date, p_end_date, p_capacity, p_group_required, p_status)
    on conflict (id) do update set
      simulation_id = excluded.simulation_id, name = excluded.name,
      start_date = excluded.start_date, end_date = excluded.end_date,
      capacity = excluded.capacity, group_required = excluded.group_required,
      status = excluded.status
    returning * into v_batch;
  return v_batch;
end;
$$;

create or replace function public.admin_save_workshop_session(
  p_id text,
  p_batch_id text,
  p_title text,
  p_session_date date,
  p_start_time time,
  p_mode text default 'Online',
  p_meeting_url text default null,
  p_mentor_user_id uuid default null
)
returns public.workshop_sessions
language plpgsql security definer set search_path = public
as $$
declare v_session public.workshop_sessions;
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  insert into public.workshop_sessions(id, batch_id, title, session_date, start_time, mode, meeting_url, mentor_user_id)
    values (p_id, p_batch_id, trim(p_title), p_session_date, p_start_time, trim(coalesce(p_mode, 'Online')), nullif(trim(p_meeting_url), ''), p_mentor_user_id)
    on conflict (id) do update set
      batch_id = excluded.batch_id, title = excluded.title,
      session_date = excluded.session_date, start_time = excluded.start_time,
      mode = excluded.mode, meeting_url = excluded.meeting_url,
      mentor_user_id = excluded.mentor_user_id
    returning * into v_session;
  return v_session;
end;
$$;

revoke execute on function public.admin_save_workshop_batch(text,text,text,date,date,integer,boolean,text) from public, anon, authenticated;
grant execute on function public.admin_save_workshop_batch(text,text,text,date,date,integer,boolean,text) to authenticated;
revoke execute on function public.admin_save_workshop_session(text,text,text,date,time,text,text,uuid) from public, anon, authenticated;
grant execute on function public.admin_save_workshop_session(text,text,text,date,time,text,text,uuid) to authenticated;
