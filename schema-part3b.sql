begin;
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
create or replace function public.delete_student(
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
  delete from public.students
   where id = p_student_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- إعادة تعيين كلمة مرور طالبة نسيتها؛ تُلغى جلساتها كلها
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
create or replace function public.change_teacher_password(
  p_session_token text,
  p_current_password text,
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
begin
  if not private.password_matches(p_current_password, v_class.teacher_password_hash) then
    raise exception 'كلمة المرور الحالية غير صحيحة' using errcode = '28000';
  end if;
  if char_length(coalesce(p_new_password, '')) < 8
     or octet_length(coalesce(p_new_password, '')) > 72 then
    raise exception 'كلمة المرور الجديدة: 8 أحرف على الأقل، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;

  update public.classes
     set teacher_password_hash = private.hash_password(p_new_password),
         failed_teacher_login_count = 0, teacher_locked_until = null
   where id = v_class.id;

  update public.sessions
     set revoked_at = now()
   where class_id = v_class.id
     and role = 'teacher'
     and revoked_at is null
     and token_hash <> private.token_hash(p_session_token);

  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================================
-- منح التنفيذ: anon ينفّذ دوال RPC المحددة فقط، ولا شيء غيرها
-- ============================================================================

commit;
