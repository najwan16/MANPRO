-- Mentor roster and attendance feed. Mentors can see only approved workshop
-- participants and can write attendance through the existing RPC.

create or replace function public.mentor_list_workshop_roster()
returns table (
  session_id text,
  batch_id text,
  batch_name text,
  session_title text,
  session_date date,
  start_time time,
  participant_user_id uuid,
  participant_name text,
  participant_email text,
  attendance_status text,
  attendance_note text
)
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.mentor_profiles where user_id = auth.uid()) and not public.is_current_user_admin() then raise exception 'Mentor access required'; end if;
  return query
    select ws.id, wb.id, wb.name, ws.title, ws.session_date, ws.start_time,
      r.user_id, coalesce(u.raw_user_meta_data->>'full_name', u.email), u.email::text,
      wa.status, wa.note
    from public.workshop_sessions ws
    join public.workshop_batches wb on wb.id = ws.batch_id
    join public.workshop_registrations r on r.batch_id = wb.id and r.status = 'approved'
    join auth.users u on u.id = r.user_id
    left join public.workshop_attendance wa on wa.session_id = ws.id and wa.user_id = r.user_id
    where ws.mentor_user_id is null or ws.mentor_user_id = auth.uid() or public.is_current_user_admin()
    order by ws.session_date, ws.start_time, participant_name;
end;
$$;

revoke execute on function public.mentor_list_workshop_roster() from public, anon, authenticated;
grant execute on function public.mentor_list_workshop_roster() to authenticated;
