-- Keep workshop sessions inside the batch window and assign only active mentors.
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
declare
  v_batch public.workshop_batches;
  v_session public.workshop_sessions;
begin
  if not public.is_current_user_admin() then raise exception 'Admin access required'; end if;
  select * into v_batch from public.workshop_batches where id = p_batch_id;
  if not found then raise exception 'Batch tidak ditemukan'; end if;
  if p_session_date < v_batch.start_date or p_session_date > v_batch.end_date then
    raise exception 'Tanggal sesi harus berada di dalam periode batch';
  end if;
  if p_mentor_user_id is not null and not exists (
    select 1 from public.mentor_profiles where user_id = p_mentor_user_id
  ) then
    raise exception 'Mentor tidak ditemukan';
  end if;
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

revoke execute on function public.admin_save_workshop_session(text,text,text,date,time,text,text,uuid) from public, anon, authenticated;
grant execute on function public.admin_save_workshop_session(text,text,text,date,time,text,text,uuid) to authenticated;
