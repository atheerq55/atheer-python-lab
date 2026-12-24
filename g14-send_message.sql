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
