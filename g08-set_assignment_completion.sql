create or replace function public.set_assignment_completion(
  p_session_token text,
  p_assignment_id uuid,
  p_done boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
  v_changed integer := 0;
  v_progress public.progress;
begin
  if not exists (
    select 1 from public.assignments a
    where a.id = p_assignment_id and a.class_id = v_student.class_id
  ) then
    raise exception 'التمرين غير موجود في فصلك' using errcode = '22023';
  end if;

  insert into public.progress (student_id) values (v_student.id)
  on conflict (student_id) do nothing;

  if coalesce(p_done, false) then
    insert into public.completions (student_id, assignment_id, class_id)
    values (v_student.id, p_assignment_id, v_student.class_id)
    on conflict (student_id, assignment_id) do nothing;
    get diagnostics v_changed = row_count;
    update public.progress
       set stars = stars + v_changed, last_activity_at = now()
     where student_id = v_student.id
    returning * into v_progress;
  else
    delete from public.completions
     where student_id = v_student.id and assignment_id = p_assignment_id;
    get diagnostics v_changed = row_count;
    update public.progress
       set stars = greatest(0, stars - v_changed), last_activity_at = now()
     where student_id = v_student.id
    returning * into v_progress;
  end if;

  return jsonb_build_object(
    'ok', true,
    'done', coalesce(p_done, false),
    'stars', v_progress.stars
  );
end;
$$;

-- حفظ ملخص إتقان المهارات من معمل القدرات (كائن JSON صغير فقط)
