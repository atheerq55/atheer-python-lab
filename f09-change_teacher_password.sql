begin;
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
commit;
