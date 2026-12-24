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
