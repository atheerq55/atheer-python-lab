begin;
create or replace function public.get_teacher_dashboard(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
begin
  return jsonb_build_object(
    'ok', true,
    'class', jsonb_build_object('id', v_class.id, 'code', v_class.code, 'name', v_class.name),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', st.id,
        'display_name', st.display_name,
        'status', st.status,
        'stars', coalesce(p.stars, 0),
        'best_score', p.best_score,
        'skill_summary', coalesce(p.skill_summary, '{}'::jsonb),
        'last_activity_at', p.last_activity_at,
        'completed_assignments', (
          select count(*) from public.completions cp where cp.student_id = st.id
        ),
        'created_at', st.created_at
      ) order by st.status, st.display_name)
      from public.students st
      left join public.progress p on p.student_id = st.id
      where st.class_id = v_class.id
    ), '[]'::jsonb),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'title', a.title, 'topic', a.topic,
        'question_count', a.question_count, 'due_date', a.due_date,
        'created_at', a.created_at
      ) order by a.due_date nulls last, a.created_at)
      from public.assignments a
      where a.class_id = v_class.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'student_id', m.student_id, 'body', m.body,
        'created_at', m.created_at
      ) order by m.created_at desc)
      from (
        select * from public.class_messages
        where class_id = v_class.id
        order by created_at desc
        limit 200
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

-- تنزيل تمرين جديد لفصل المعلمة
create or replace function public.create_assignment(
  p_session_token text,
  p_title text,
  p_topic text,
  p_question_count integer default 10,
  p_due_date date default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_assignment public.assignments;
begin
  if (select count(*) from public.assignments a where a.class_id = v_class.id) >= 500 then
    raise exception 'بلغتِ حد تمارين هذا الفصل' using errcode = '22023';
  end if;

  insert into public.assignments (class_id, title, topic, question_count, due_date)
  values (
    v_class.id, btrim(coalesce(p_title, '')), p_topic,
    coalesce(p_question_count, 10), p_due_date
  )
  returning * into v_assignment;

  return jsonb_build_object('ok', true, 'assignment', jsonb_build_object(
    'id', v_assignment.id, 'title', v_assignment.title, 'topic', v_assignment.topic,
    'question_count', v_assignment.question_count, 'due_date', v_assignment.due_date
  ));
end;
$$;

-- حذف تمرين من فصل المعلمة (تُحذف إنجازاته تبعًا له)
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
create or replace function public.send_message(
  p_session_token text,
  p_body text,
  p_student_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_message public.class_messages;
begin
  if p_student_id is not null and not exists (
    select 1 from public.students st
    where st.id = p_student_id and st.class_id = v_class.id
  ) then
    raise exception 'الطالبة غير موجودة في فصلك' using errcode = '22023';
  end if;
  if (select count(*) from public.class_messages m where m.class_id = v_class.id) >= 2000 then
    raise exception 'بلغتِ حد رسائل هذا الفصل' using errcode = '22023';
  end if;

  insert into public.class_messages (class_id, student_id, body)
  values (v_class.id, p_student_id, btrim(coalesce(p_body, '')))
  returning * into v_message;

  return jsonb_build_object('ok', true, 'message', jsonb_build_object(
    'id', v_message.id, 'student_id', v_message.student_id,
    'body', v_message.body, 'created_at', v_message.created_at
  ));
end;
$$;

-- موافقة المعلمة على انضمام طالبة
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

revoke all on function public.create_class(text, text) from public, authenticated;
revoke all on function public.teacher_login(text, text) from public, authenticated;
revoke all on function public.join_class(text, text, text) from public, authenticated;
revoke all on function public.student_login(text, text, text) from public, authenticated;
revoke all on function public.logout(text) from public, authenticated;
revoke all on function public.get_student_dashboard(text) from public, authenticated;
revoke all on function public.record_simulation_result(text, integer) from public, authenticated;
revoke all on function public.set_assignment_completion(text, uuid, boolean) from public, authenticated;
revoke all on function public.save_skill_summary(text, jsonb) from public, authenticated;
revoke all on function public.change_student_password(text, text, text) from public, authenticated;
revoke all on function public.get_teacher_dashboard(text) from public, authenticated;
revoke all on function public.create_assignment(text, text, text, integer, date) from public, authenticated;
revoke all on function public.delete_assignment(text, uuid) from public, authenticated;
revoke all on function public.send_message(text, text, uuid) from public, authenticated;
revoke all on function public.approve_student(text, uuid) from public, authenticated;
revoke all on function public.delete_student(text, uuid) from public, authenticated;
revoke all on function public.reset_student_password(text, uuid, text) from public, authenticated;
revoke all on function public.rotate_class_code(text) from public, authenticated;
revoke all on function public.change_teacher_password(text, text, text) from public, authenticated;

grant execute on function public.create_class(text, text) to anon;
grant execute on function public.teacher_login(text, text) to anon;
grant execute on function public.join_class(text, text, text) to anon;
grant execute on function public.student_login(text, text, text) to anon;
grant execute on function public.logout(text) to anon;
grant execute on function public.get_student_dashboard(text) to anon;
grant execute on function public.record_simulation_result(text, integer) to anon;
grant execute on function public.set_assignment_completion(text, uuid, boolean) to anon;
grant execute on function public.save_skill_summary(text, jsonb) to anon;
grant execute on function public.change_student_password(text, text, text) to anon;
grant execute on function public.get_teacher_dashboard(text) to anon;
grant execute on function public.create_assignment(text, text, text, integer, date) to anon;
grant execute on function public.delete_assignment(text, uuid) to anon;
grant execute on function public.send_message(text, text, uuid) to anon;
grant execute on function public.approve_student(text, uuid) to anon;
grant execute on function public.delete_student(text, uuid) to anon;
grant execute on function public.reset_student_password(text, uuid, text) to anon;
grant execute on function public.rotate_class_code(text) to anon;
grant execute on function public.change_teacher_password(text, text, text) to anon;

commit;

-- ============================================================================
