-- Manual assessment belongs to the assigned mentor, not the admin role.
-- Keep this migration safe when the optional frontend-enrollment migration
-- has not been applied yet.
alter table public.mentor_assignments
  add column if not exists participant_user_id uuid references auth.users(id) on delete cascade;

revoke execute on function public.admin_list_submission_reviews() from authenticated;
revoke execute on function public.admin_review_submission(uuid, integer, text) from authenticated;

drop policy if exists "owners and admins read submission files" on storage.objects;
drop policy if exists "owners and assigned mentors read submission files" on storage.objects;
create policy "owners and assigned mentors read submission files" on storage.objects
  for select to authenticated using (
    bucket_id = 'simulation-submissions'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
        from public.simulation_submissions ss
        join public.simulation_attempts a on a.id = ss.attempt_id
        where a.user_id = ((storage.foldername(name))[1])::uuid
          and exists (
            select 1 from public.mentor_assignments ma
            where ma.mentor_user_id = (select auth.uid())
              and ma.simulation_id = a.simulation_id
              and (
                (ma.participant_user_id is not null and ma.participant_user_id = a.user_id)
                or (ma.group_id is not null and ma.group_id = a.group_id)
                or (ma.participant_user_id is null and ma.group_id is null)
              )
          )
      )
    )
  );

create or replace function public.mentor_list_submission_reviews()
returns table (
  submission_id uuid, attempt_id uuid, task_id text, simulation_id text,
  simulation_title text, task_title text, user_id uuid, user_email text,
  submitted_at timestamptz, review_status text, manual_score integer,
  manual_feedback text, reviewed_at timestamptz, answers jsonb, rubric jsonb
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.mentor_profiles where user_id = auth.uid()) then
    raise exception 'Mentor access required' using errcode = '42501';
  end if;
  return query
    select ss.id, ss.attempt_id, ss.task_id, s.id, s.title, t.title,
      a.user_id, u.email::text, ss.submitted_at, ss.review_status,
      ss.manual_score, ss.manual_feedback, ss.reviewed_at, ss.answers,
      coalesce(t.definition->'questions', '[]'::jsonb)
    from public.simulation_submissions ss
    join public.simulation_attempts a on a.id = ss.attempt_id
    join auth.users u on u.id = a.user_id
    join public.simulations s on s.id = a.simulation_id
    join public.simulation_tasks t on t.id = ss.task_id
    where (coalesce((t.definition->>'manualReview')::boolean, false)
      or exists (select 1 from jsonb_array_elements(coalesce(t.definition->'fields', '[]'::jsonb)) f where f->>'type' = 'file'))
      and exists (
        select 1 from public.mentor_assignments ma
        where ma.mentor_user_id = auth.uid()
          and ma.simulation_id = a.simulation_id
          and (
            (ma.participant_user_id is not null and ma.participant_user_id = a.user_id)
            or (ma.group_id is not null and ma.group_id = a.group_id)
            or (ma.participant_user_id is null and ma.group_id is null)
          )
      )
    order by (ss.review_status = 'pending') desc, ss.submitted_at desc;
end;
$$;
revoke all on function public.mentor_list_submission_reviews() from public, anon;
grant execute on function public.mentor_list_submission_reviews() to authenticated;

create or replace function public.mentor_review_submission(
  p_submission_id uuid, p_score integer, p_feedback text
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.mentor_profiles where user_id = auth.uid()) then
    raise exception 'Mentor access required' using errcode = '42501';
  end if;
  if p_score is null or p_score < 0 or p_score > 100 then
    raise exception 'Score must be between 0 and 100';
  end if;
  if length(btrim(coalesce(p_feedback, ''))) < 5 then
    raise exception 'Feedback must contain at least 5 characters';
  end if;
  update public.simulation_submissions ss
  set review_status = 'reviewed', manual_score = p_score,
      manual_feedback = btrim(p_feedback), reviewed_by = auth.uid(), reviewed_at = now(),
      score = p_score,
      assessment = jsonb_build_object(
        'score', p_score,
        'breakdown', jsonb_build_array(jsonb_build_object(
          'fieldId', 'mentor-review', 'label', 'Penilaian mentor',
          'earned', p_score, 'max', 100, 'correct', p_score >= 70,
          'feedback', btrim(p_feedback)
        )), 'rubricVersion', 'MENTOR-1', 'gradedAt', now()
      )
  where ss.id = p_submission_id and ss.review_status in ('pending', 'reviewed')
    and exists (
      select 1 from public.simulation_attempts a
      join public.mentor_assignments ma on ma.simulation_id = a.simulation_id
      where a.id = ss.attempt_id and ma.mentor_user_id = auth.uid()
        and (
          (ma.participant_user_id is not null and ma.participant_user_id = a.user_id)
          or (ma.group_id is not null and ma.group_id = a.group_id)
          or (ma.participant_user_id is null and ma.group_id is null)
        )
    );
  if not found then raise exception 'Submission not found or not assigned to this mentor'; end if;
end;
$$;
revoke all on function public.mentor_review_submission(uuid, integer, text) from public, anon;
grant execute on function public.mentor_review_submission(uuid, integer, text) to authenticated;

-- Ensure the built-in Frontend simulation exists in installations that used
-- the catalog migration but did not run the seed script. The client keeps the
-- authored task definitions locally, while these normalized rows are required
-- for entitlements, attempts, submissions, and mentor enrollment foreign keys.
insert into public.simulation_companies (id, name, definition)
values ('langit', 'PT Langit Digital Indonesia', '{"id":"langit","name":"PT Langit Digital Indonesia","initials":"LD"}'::jsonb)
on conflict (id) do nothing;

insert into public.simulations (id, company_id, role_name, title, price_idr, status, definition)
values (
  'frontend-developer', 'langit', 'Frontend Developer', 'Bangun Portal Pemesanan Ruang',
  29000, 'ready',
  '{"id":"frontend-developer","role":"Frontend Developer","title":"Bangun Portal Pemesanan Ruang","freeTrialEnabled":false,"mentoringEnabled":true,"projectType":"individual"}'::jsonb
)
on conflict (id) do update set status = 'ready', company_id = excluded.company_id,
  role_name = excluded.role_name, title = excluded.title, price_idr = excluded.price_idr;

insert into public.simulation_tasks (id, simulation_id, sequence, title, definition)
values
  ('frontend-orientasi', 'frontend-developer', 1, 'Masuk ke tim dan pahami proyek', '{}'::jsonb),
  ('frontend-rancang', 'frontend-developer', 2, 'Rancang alur dan struktur halaman', '{}'::jsonb),
  ('frontend-bangun', 'frontend-developer', 3, 'Bangun antarmuka awal', '{}'::jsonb),
  ('frontend-interaksi', 'frontend-developer', 4, 'Tambahkan pencarian dan pemesanan', '{}'::jsonb),
  ('frontend-uji', 'frontend-developer', 5, 'Uji dan perbaiki pengalaman', '{}'::jsonb),
  ('frontend-serah-terima', 'frontend-developer', 6, 'Serahkan proyek ke tim produk', '{}'::jsonb)
on conflict (id) do update set simulation_id = excluded.simulation_id,
  sequence = excluded.sequence, title = excluded.title;

-- Repair purchases that were written to the application snapshot before the
-- normalized catalog row existed. This keeps existing participants enrolled.
insert into public.simulation_entitlements (user_id, simulation_id, status)
select uas.user_id, item.value ->> 'simulationId', 'active'
from public.user_app_state uas
cross join lateral jsonb_array_elements(coalesce(uas.state -> 'entitlements', '[]'::jsonb)) item(value)
join public.simulations s on s.id = item.value ->> 'simulationId' and s.status = 'ready'
join auth.users u on u.id = uas.user_id
where lower(coalesce(item.value ->> 'userEmail', '')) = lower(coalesce(u.email::text, ''))
on conflict (user_id, simulation_id) do update set status = 'active';
