create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.normalize_name(p_name text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')));
$$;

-- تجزئة كلمة المرور بـ bcrypt مع ملح عشوائي لكل كلمة
