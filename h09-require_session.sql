create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.require_session(p_token text, p_role text)
returns public.sessions
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_session public.sessions;
begin
  select s.* into v_session
  from public.sessions s
  where s.token_hash = private.token_hash(p_token)
    and s.role = p_role
    and s.revoked_at is null
    and s.expires_at > now();

  if not found then
    raise exception 'انتهت الجلسة أو بيانات الدخول غير صالحة؛ سجّلي الدخول مرة أخرى'
      using errcode = '28000';
  end if;

  update public.sessions
     set last_used_at = now()
   where id = v_session.id;

  return v_session;
end;
$$;

-- التحقق أن الجلسة لطالبة معتمدة (active) وإرجاع صف الطالبة
