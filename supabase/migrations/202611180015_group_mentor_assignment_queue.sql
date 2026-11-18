-- Expose complete groups to admin mentor assignment without giving partners app access.
create or replace function public.admin_list_group_mentor_candidates()
returns table(
  group_id uuid,
  simulation_id text,
  simulation_title text,
  group_name text,
  member_count integer,
  required_members integer,
  group_status text,
  mentor_user_id uuid
)
language plpgsql security definer set search_path=''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin required' using errcode='42501';
  end if;
  return query
    select g.id, g.simulation_id, s.title, g.name,
      (select count(*)::integer from public.group_members gm where gm.group_id=g.id),
      coalesce((s.definition->>'maxMembers')::integer, 0),
      g.status, a.mentor_user_id
    from public.project_groups g
    join public.simulations s on s.id=g.simulation_id
    left join public.mentor_assignments a on a.group_id=g.id
    where g.status='forming'
    order by g.created_at desc;
end;
$$;
revoke all on function public.admin_list_group_mentor_candidates() from public, anon;
grant execute on function public.admin_list_group_mentor_candidates() to authenticated;
