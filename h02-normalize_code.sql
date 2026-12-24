create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.normalize_code(p_code text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
$$;

