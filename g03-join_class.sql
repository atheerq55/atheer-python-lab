create or replace function public.join_class(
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

  if not found then
    raise exception 'رمز الفصل غير صحيح؛ تأكدي من الرمز الذي أعطتك إياه معلمتك'
      using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 2 and 60 then
    raise exception 'اكتبي اسمك (حرفان إلى 60 حرفًا)' using errcode = '22023';
  end if;
  if char_length(coalesce(p_password, '')) < 6
     or octet_length(coalesce(p_password, '')) > 72 then
    raise exception 'كلمة المرور: 6 أحرف على الأقل للمعمل فقط، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;
  if (select count(*) from public.students st where st.class_id = v_class.id) >= 200 then
    raise exception 'اكتمل عدد طالبات هذا الفصل؛ راجعي معلمتك' using errcode = '22023';
  end if;

  begin
    insert into public.students (class_id, display_name, password_hash)
    values (v_class.id, btrim(p_display_name), private.hash_password(p_password))
    returning * into v_student;
  exception when unique_violation then
    raise exception 'هذا الاسم مسجل في الفصل من قبل؛ سجّلي الدخول بدل الانضمام'
      using errcode = '22023';
  end;

  insert into public.progress (student_id) values (v_student.id);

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

-- تسجيل دخول طالبة برمز الفصل واسمها وكلمة مرورها
