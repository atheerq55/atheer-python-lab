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
