create or replace function public.create_class(
  p_class_name text,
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
  if char_length(btrim(coalesce(p_class_name, ''))) not between 2 and 80 then
    raise exception 'اكتبي اسم الفصل (حرفان إلى 80 حرفًا)' using errcode = '22023';
  end if;
  if char_length(coalesce(p_teacher_password, '')) < 8
     or octet_length(coalesce(p_teacher_password, '')) > 72 then
    raise exception 'كلمة مرور المعلمة: 8 أحرف على الأقل، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;

  insert into public.classes (code, name, teacher_password_hash)
  values (
    private.generate_class_code(),
    btrim(p_class_name),
    private.hash_password(p_teacher_password)
  )
  returning * into v_class;

  return jsonb_build_object(
    'ok', true,
    'class', jsonb_build_object(
      'id', v_class.id, 'code', v_class.code, 'name', v_class.name
    )
  ) || private.create_session(v_class.id, null, 'teacher', interval '1 day');
end;
$$;

-- تسجيل دخول المعلمة برمز الفصل وكلمة مرورها
-- يرجع ok=false عند الخطأ بدل رفع استثناء حتى يُحفظ عدّاد المحاولات الفاشلة
