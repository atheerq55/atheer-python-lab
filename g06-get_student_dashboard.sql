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
