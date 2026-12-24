create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.create_session(
  p_class_id uuid,
  p_student_id uuid,
  p_role text,
  p_valid_for interval
)
returns jsonb
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires timestamptz := now() + p_valid_for;
begin
  insert into public.sessions (class_id, student_id, role, token_hash, expires_at)
  values (p_class_id, p_student_id, p_role, private.token_hash(v_token), v_expires);
  return jsonb_build_object('session_token', v_token, 'expires_at', v_expires);
end;
$$;

-- التحقق من جلسة صالحة لدور محدد
