create or replace function public.record_simulation_result(
  p_session_token text,
  p_score integer
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
  v_progress public.progress;
begin
  if p_score is null or p_score not between 0 and 100 then
    raise exception 'النتيجة يجب أن تكون بين 0 و100' using errcode = '22023';
  end if;

  insert into public.progress (student_id, best_score, last_activity_at)
  values (v_student.id, p_score, now())
  on conflict (student_id) do update
     set best_score = greatest(coalesce(progress.best_score, 0), excluded.best_score),
         last_activity_at = now()
  returning * into v_progress;

  return jsonb_build_object(
    'ok', true, 'stars', v_progress.stars, 'best_score', v_progress.best_score
  );
end;
$$;

-- تسجيل إنجاز تمرين أو إلغاؤه؛ نجمة واحدة لكل تمرين منجز
