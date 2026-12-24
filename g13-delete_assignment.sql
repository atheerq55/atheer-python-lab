create or replace function public.delete_assignment(
  p_session_token text,
  p_assignment_id uuid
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
  delete from public.assignments
   where id = p_assignment_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- إرسال رسالة تشجيع للفصل كله (p_student_id فارغ) أو لطالبة محددة
