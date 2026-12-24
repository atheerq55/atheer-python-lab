create or replace function public.save_skill_summary(
  p_session_token text,
  p_skill_summary jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
begin
  if p_skill_summary is null
     or jsonb_typeof(p_skill_summary) <> 'object'
     or pg_column_size(p_skill_summary) > 16384 then
    raise exception 'ملخص المهارات غير صالح أو كبير جدًا' using errcode = '22023';
  end if;

  insert into public.progress (student_id, skill_summary, last_activity_at)
  values (v_student.id, p_skill_summary, now())
  on conflict (student_id) do update
     set skill_summary = excluded.skill_summary, last_activity_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

-- تغيير الطالبة كلمة مرورها؛ تُلغى جلساتها الأخرى
