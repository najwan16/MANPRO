-- Allow either side of an assignment to start a mentoring conversation.
-- Existing participant-created conversations continue to work unchanged.

drop policy if exists "mentoring request scope" on public.mentoring_requests;
create policy "mentoring request scope" on public.mentoring_requests for select to authenticated
  using (
    author_user_id = auth.uid()
    or public.is_current_user_admin()
    or exists (
      select 1 from public.mentor_assignments a
      where a.id = assignment_id
        and (
          a.mentor_user_id = auth.uid()
          or a.participant_user_id = auth.uid()
          or (a.group_id is not null and public.is_project_group_member(a.group_id))
          or (a.participant_user_id is null and a.group_id is null and exists (
            select 1 from public.simulation_entitlements e
            where e.user_id = auth.uid() and e.simulation_id = a.simulation_id and e.status = 'active'
          ))
        )
    )
  );

drop policy if exists "mentoring message scope" on public.mentoring_messages;
create policy "mentoring message scope" on public.mentoring_messages for select to authenticated
  using (
    exists (
      select 1
      from public.mentoring_requests r
      join public.mentor_assignments a on a.id = r.assignment_id
      where r.id = request_id
        and (
          r.author_user_id = auth.uid()
          or a.mentor_user_id = auth.uid()
          or a.participant_user_id = auth.uid()
          or (a.group_id is not null and public.is_project_group_member(a.group_id))
          or (a.participant_user_id is null and a.group_id is null and exists (
            select 1 from public.simulation_entitlements e
            where e.user_id = auth.uid() and e.simulation_id = a.simulation_id and e.status = 'active'
          ))
          or public.is_current_user_admin()
        )
    )
  );

create or replace function public.open_mentoring_request(p_assignment_id uuid,p_title text,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_assignment public.mentor_assignments%rowtype; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v_assignment from public.mentor_assignments where id=p_assignment_id;
  if not found then raise exception 'Mentor assignment not found'; end if;
  if auth.uid() <> v_assignment.mentor_user_id
    and (v_assignment.participant_user_id is null or v_assignment.participant_user_id <> auth.uid())
    and (v_assignment.group_id is null or not public.is_project_group_member(v_assignment.group_id))
    then
      if not exists(select 1 from public.simulation_entitlements where user_id=auth.uid() and simulation_id=v_assignment.simulation_id and status='active')
        then raise exception 'Project access required' using errcode='42501';
      end if;
    end if;
  if v_assignment.participant_user_id is not null and auth.uid() <> v_assignment.mentor_user_id and v_assignment.participant_user_id <> auth.uid()
    then raise exception 'This mentor is assigned to another participant' using errcode='42501'; end if;
  if v_assignment.group_id is not null and auth.uid() <> v_assignment.mentor_user_id and not public.is_project_group_member(v_assignment.group_id)
    then raise exception 'Group access required' using errcode='42501'; end if;
  insert into public.mentoring_requests(assignment_id,author_user_id,title) values(p_assignment_id,auth.uid(),trim(p_title)) returning id into v_id;
  insert into public.mentoring_messages(request_id,author_user_id,body) values(v_id,auth.uid(),trim(p_body));
  return v_id;
end;$$;

revoke all on function public.open_mentoring_request(uuid,text,text) from public,anon;
grant execute on function public.open_mentoring_request(uuid,text,text) to authenticated;
