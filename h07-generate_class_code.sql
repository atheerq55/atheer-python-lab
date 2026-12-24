create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function private.generate_class_code()
returns text
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
  v_i integer;
begin
  for v_attempt in 1..100 loop
    v_code := 'ATH-';
    for v_i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    end loop;
    if not exists (select 1 from public.classes c where c.code = v_code) then
      return v_code;
    end if;
  end loop;
  raise exception 'تعذر توليد رمز فصل فريد، حاولي مرة أخرى';
end;
$$;

-- إنشاء جلسة وإرجاع رمزها مرة واحدة فقط (تُحفظ بصمته)
