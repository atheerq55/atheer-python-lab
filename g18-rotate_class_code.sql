create or replace function public.rotate_class_code(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_code text := private.generate_class_code();
begin
  update public.classes set code = v_code where id = v_class.id;
  return jsonb_build_object('ok', true, 'code', v_code);
end;
$$;

-- تغيير كلمة مرور المعلمة؛ تُلغى جلسات المعلمة الأخرى
