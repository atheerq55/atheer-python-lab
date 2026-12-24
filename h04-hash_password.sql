create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.hash_password(p_password text)
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select extensions.crypt(p_password, extensions.gen_salt('bf', 10));
$$;

