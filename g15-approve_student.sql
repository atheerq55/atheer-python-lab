create or replace function public.approve_student(
  p_session_token text,
  p_student_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_changed integer;
begin
  update public.students
     set status = 'active', approved_at = coalesce(approved_at, now())
   where id = p_student_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- حذف طالبة وكل بياناتها نهائيًا (أو رفض انضمامها)
