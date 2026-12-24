create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.token_hash(p_token text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- توليد رمز فصل فريد بلا أحرف ملتبسة (لا I ولا L ولا O ولا 0 ولا 1)
