create or replace function public.teacher_login(
  p_class_code text,
  p_teacher_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes;
begin
  select c.* into v_class
  from public.classes c
  where c.code = private.normalize_code(p_class_code);

  if not found then
    perform extensions.crypt(coalesce(p_teacher_password, ''), extensions.gen_salt('bf', 10));
    return jsonb_build_object('ok', false, 'error', 'رمز الفصل أو كلمة المرور غير صحيحة');
  end if;

  if v_class.teacher_locked_until is not null and v_class.teacher_locked_until > now() then
    return jsonb_build_object('ok', false,
      'error', 'توقفت محاولات الدخول مؤقتًا بعد محاولات فاشلة؛ حاولي بعد قليل');
  end if;

  if not private.password_matches(p_teacher_password, v_class.teacher_password_hash) then
    update public.classes
       set failed_teacher_login_count = failed_teacher_login_count + 1,
           teacher_locked_until = case
             when failed_teacher_login_count + 1 >= 5
             then now() + interval '15 minutes'
             else teacher_locked_until
           end
     where id = v_class.id;
    return jsonb_build_object('ok', false, 'error', 'رمز الفصل أو كلمة المرور غير صحيحة');
  end if;

  update public.classes
     set failed_teacher_login_count = 0, teacher_locked_until = null
   where id = v_class.id;

  return jsonb_build_object(
    'ok', true,
    'class', jsonb_build_object(
      'id', v_class.id, 'code', v_class.code, 'name', v_class.name
    )
  ) || private.create_session(v_class.id, null, 'teacher', interval '1 day');
end;
$$;

-- انضمام طالبة برمز الفصل واسمها وكلمة مرور تختارها؛ تبقى قيد موافقة المعلمة
