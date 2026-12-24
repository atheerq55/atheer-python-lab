create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.password_matches(p_password text, p_hash text)
returns boolean
language sql
stable
set search_path = public, extensions
as $$
  select p_hash is not null
     and extensions.crypt(coalesce(p_password, ''), p_hash) = p_hash;
$$;

