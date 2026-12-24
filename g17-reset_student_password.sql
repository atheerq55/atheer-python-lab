create or replace function public.reset_student_password(
  p_session_token text,
  p_student_id uuid,
  p_new_password text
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
  if char_length(coalesce(p_new_password, '')) < 6
     or octet_length(coalesce(p_new_password, '')) > 72 then
    raise exception 'كلمة المرور الجديدة: 6 أحرف على الأقل، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;

  update public.students
     set password_hash = private.hash_password(p_new_password),
         failed_login_count = 0, locked_until = null
   where id = p_student_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;

  if v_changed > 0 then
    update public.sessions
       set revoked_at = now()
     where student_id = p_student_id and role = 'student' and revoked_at is null;
  end if;

  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- تغيير رمز الفصل عند تسرّبه؛ جلسات الطالبات الحالية تبقى صالحة
