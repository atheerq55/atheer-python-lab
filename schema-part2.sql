begin;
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
create or replace function public.logout(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
begin
  update public.sessions
     set revoked_at = now()
   where token_hash = private.token_hash(p_session_token)
     and revoked_at is null;
  return jsonb_build_object('ok', true);
end;
$$;

-- لوحة الطالبة: تقدمها وتمارين فصلها ورسائلها؛ وقيد الموافقة ترى حالتها فقط
create or replace function public.get_student_dashboard(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_session public.sessions := private.require_session(p_session_token, 'student');
  v_student public.students;
  v_class public.classes;
begin
  select st.* into v_student from public.students st where st.id = v_session.student_id;
  select c.* into v_class from public.classes c where c.id = v_session.class_id;

  if v_student.status <> 'active' then
    return jsonb_build_object(
      'ok', true,
      'status', v_student.status,
      'class', jsonb_build_object('id', v_class.id, 'code', v_class.code, 'name', v_class.name),
      'student', jsonb_build_object('id', v_student.id, 'display_name', v_student.display_name)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', v_student.status,
    'class', jsonb_build_object('id', v_class.id, 'code', v_class.code, 'name', v_class.name),
    'student', jsonb_build_object('id', v_student.id, 'display_name', v_student.display_name),
    'progress', (
      select jsonb_build_object(
        'stars', p.stars,
        'best_score', p.best_score,
        'skill_summary', p.skill_summary,
        'last_activity_at', p.last_activity_at
      )
      from public.progress p
      where p.student_id = v_student.id
    ),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'title', a.title,
        'topic', a.topic,
        'question_count', a.question_count,
        'due_date', a.due_date,
        'done', cp.student_id is not null,
        'done_at', cp.done_at
      ) order by a.due_date nulls last, a.created_at)
      from public.assignments a
      left join public.completions cp
        on cp.assignment_id = a.id and cp.student_id = v_student.id
      where a.class_id = v_class.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'body', m.body, 'created_at', m.created_at,
        'to_all', m.student_id is null
      ) order by m.created_at desc)
      from (
        select * from public.class_messages
        where class_id = v_class.id
          and (student_id is null or student_id = v_student.id)
        order by created_at desc
        limit 100
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

-- تسجيل نتيجة محاكاة: تُحدّث أفضل نتيجة فقط ولا تنقصها
create or replace function public.record_simulation_result(
  p_session_token text,
  p_score integer
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
  v_progress public.progress;
begin
  if p_score is null or p_score not between 0 and 100 then
    raise exception 'النتيجة يجب أن تكون بين 0 و100' using errcode = '22023';
  end if;

  insert into public.progress (student_id, best_score, last_activity_at)
  values (v_student.id, p_score, now())
  on conflict (student_id) do update
     set best_score = greatest(coalesce(progress.best_score, 0), excluded.best_score),
         last_activity_at = now()
  returning * into v_progress;

  return jsonb_build_object(
    'ok', true, 'stars', v_progress.stars, 'best_score', v_progress.best_score
  );
end;
$$;

-- تسجيل إنجاز تمرين أو إلغاؤه؛ نجمة واحدة لكل تمرين منجز
create or replace function public.set_assignment_completion(
  p_session_token text,
  p_assignment_id uuid,
  p_done boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
  v_changed integer := 0;
  v_progress public.progress;
begin
  if not exists (
    select 1 from public.assignments a
    where a.id = p_assignment_id and a.class_id = v_student.class_id
  ) then
    raise exception 'التمرين غير موجود في فصلك' using errcode = '22023';
  end if;

  insert into public.progress (student_id) values (v_student.id)
  on conflict (student_id) do nothing;

  if coalesce(p_done, false) then
    insert into public.completions (student_id, assignment_id, class_id)
    values (v_student.id, p_assignment_id, v_student.class_id)
    on conflict (student_id, assignment_id) do nothing;
    get diagnostics v_changed = row_count;
    update public.progress
       set stars = stars + v_changed, last_activity_at = now()
     where student_id = v_student.id
    returning * into v_progress;
  else
    delete from public.completions
     where student_id = v_student.id and assignment_id = p_assignment_id;
    get diagnostics v_changed = row_count;
    update public.progress
       set stars = greatest(0, stars - v_changed), last_activity_at = now()
     where student_id = v_student.id
    returning * into v_progress;
  end if;

  return jsonb_build_object(
    'ok', true,
    'done', coalesce(p_done, false),
    'stars', v_progress.stars
  );
end;
$$;

-- حفظ ملخص إتقان المهارات من معمل القدرات (كائن JSON صغير فقط)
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
create or replace function public.change_student_password(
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
  v_student public.students := private.require_active_student(p_session_token);
begin
  if not private.password_matches(p_current_password, v_student.password_hash) then
    raise exception 'كلمة المرور الحالية غير صحيحة' using errcode = '28000';
  end if;
  if char_length(coalesce(p_new_password, '')) < 6
     or octet_length(coalesce(p_new_password, '')) > 72 then
    raise exception 'كلمة المرور الجديدة: 6 أحرف على الأقل، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;

  update public.students
     set password_hash = private.hash_password(p_new_password),
         failed_login_count = 0, locked_until = null
   where id = v_student.id;

  update public.sessions
     set revoked_at = now()
   where student_id = v_student.id
     and role = 'student'
     and revoked_at is null
     and token_hash <> private.token_hash(p_session_token);

  return jsonb_build_object('ok', true);
end;
$$;

-- لوحة المعلمة: طالبات فصلها وتقدمهن وتمارينها ورسائلها فقط
commit;
