create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.require_teacher_class(p_token text)
returns public.classes
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_session public.sessions := private.require_session(p_token, 'teacher');
  v_class public.classes;
begin
  select c.* into v_class
  from public.classes c
  where c.id = v_session.class_id;

  if not found then
    raise exception 'الفصل غير موجود' using errcode = '28000';
  end if;

  return v_class;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.normalize_code(text) from public, anon, authenticated;
revoke all on function private.normalize_name(text) from public, anon, authenticated;
revoke all on function private.hash_password(text) from public, anon, authenticated;
revoke all on function private.password_matches(text, text) from public, anon, authenticated;
revoke all on function private.token_hash(text) from public, anon, authenticated;
revoke all on function private.generate_class_code() from public, anon, authenticated;
revoke all on function private.create_session(uuid, uuid, text, interval) from public, anon, authenticated;
revoke all on function private.require_session(text, text) from public, anon, authenticated;
revoke all on function private.require_active_student(text) from public, anon, authenticated;
revoke all on function private.require_teacher_class(text) from public, anon, authenticated;

-- ============================================================================
-- دوال RPC العامة (المسموح للمفتاح العام anon بتنفيذها فقط)
-- ============================================================================

-- إنشاء فصل جديد بكلمة مرور معلمة؛ يرجع رمز الفصل وجلسة معلمة ليوم واحد