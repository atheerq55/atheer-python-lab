create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.require_active_student(p_token text)
returns public.students
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_session public.sessions := private.require_session(p_token, 'student');
  v_student public.students;
begin
  select st.* into v_student
  from public.students st
  where st.id = v_session.student_id;

  if not found or v_student.status <> 'active' then
    raise exception 'حسابك بانتظار موافقة المعلمة على انضمامك للفصل'
      using errcode = '28000';
  end if;

  return v_student;
end;
$$;

-- التحقق أن الجلسة لمعلمة وإرجاع صف فصلها
