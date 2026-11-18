-- Avoid PL/pgSQL return-column name collisions with mentor_profiles.user_id.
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
  if not exists (select 1 from public.mentor_profiles mp where mp.user_id = auth.uid()) then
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

create or replace function public.mentor_review_submission(
  p_submission_id uuid, p_score integer, p_feedback text
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.mentor_profiles mp where mp.user_id = auth.uid()) then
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
      assessment = jsonb_build_object(
        'score', p_score,
        'breakdown', jsonb_build_array(jsonb_build_object(
          'fieldId', 'manual-review', 'label', 'Penilaian mentor',
          'earned', p_score, 'max', 100, 'correct', p_score >= 70,
          'feedback', btrim(p_feedback)
        )),
        'rubricVersion', 'MENTOR-1', 'gradedAt', now()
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

revoke execute on function public.mentor_list_submission_reviews() from public, anon;
grant execute on function public.mentor_list_submission_reviews() to authenticated;
revoke execute on function public.mentor_review_submission(uuid, integer, text) from public, anon;
grant execute on function public.mentor_review_submission(uuid, integer, text) to authenticated;
