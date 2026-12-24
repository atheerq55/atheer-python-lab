create or replace function public.logout(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
begin
  update public.sessions
     set revoked_at = now()
   where token_hash = private.token_hash(p_session_token)
     and revoked_at is null;
  return jsonb_build_object('ok', true);
end;
$$;

-- لوحة الطالبة: تقدمها وتمارين فصلها ورسائلها؛ وقيد الموافقة ترى حالتها فقط
