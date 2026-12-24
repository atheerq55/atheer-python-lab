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
commit;
