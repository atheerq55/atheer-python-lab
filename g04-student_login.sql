create or replace function public.student_login(
  p_class_code text,
  p_display_name text,
  p_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes;
  v_student public.students;
begin
  select c.* into v_class
  from public.classes c
  where c.code = private.normalize_code(p_class_code);

  if found then
    select st.* into v_student
    from public.students st
    where st.class_id = v_class.id
      and st.normalized_name = private.normalize_name(p_display_name);
  end if;

  if v_student.id is null then
    perform extensions.crypt(coalesce(p_password, ''), extensions.gen_salt('bf', 10));
    return jsonb_build_object('ok', false,
      'error', 'رمز الفصل أو الاسم أو كلمة المرور غير صحيحة');
  end if;

  if v_student.locked_until is not null and v_student.locked_until > now() then
    return jsonb_build_object('ok', false,
      'error', 'توقفت محاولات الدخول مؤقتًا بعد محاولات فاشلة؛ حاولي بعد قليل');
  end if;

  if not private.password_matches(p_password, v_student.password_hash) then
    update public.students
       set failed_login_count = failed_login_count + 1,
           locked_until = case
             when failed_login_count + 1 >= 5
             then now() + interval '15 minutes'
             else locked_until
           end
     where id = v_student.id;
    return jsonb_build_object('ok', false,
      'error', 'رمز الفصل أو الاسم أو كلمة المرور غير صحيحة');
  end if;

  update public.students
     set failed_login_count = 0, locked_until = null
   where id = v_student.id;

  return jsonb_build_object(
    'ok', true,
    'status', v_student.status,
    'class', jsonb_build_object(
      'id', v_class.id, 'code', v_class.code, 'name', v_class.name
    ),
    'student', jsonb_build_object(
      'id', v_student.id, 'display_name', v_student.display_name
    )
  ) || private.create_session(v_class.id, v_student.id, 'student', interval '30 days');
end;
$$;

-- إنهاء الجلسة الحالية (معلمة أو طالبة)
