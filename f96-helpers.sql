create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- مخطط خاص للدوال المساعدة: لا يصل إليه المفتاح العام
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ============================================================================
-- الجداول
-- ============================================================================

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists classes_set_updated_at on public.classes;
create trigger classes_set_updated_at
  before update on public.classes
  for each row execute function private.set_updated_at();

drop trigger if exists students_set_updated_at on public.students;
create trigger students_set_updated_at
  before update on public.students
  for each row execute function private.set_updated_at();

drop trigger if exists progress_set_updated_at on public.progress;
create trigger progress_set_updated_at
  before update on public.progress
  for each row execute function private.set_updated_at();

-- ============================================================================
-- إغلاق الوصول المباشر إلى الجداول
-- ============================================================================

alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.progress enable row level security;
alter table public.assignments enable row level security;
alter table public.completions enable row level security;
alter table public.class_messages enable row level security;
alter table public.sessions enable row level security;

revoke all privileges on table
  public.classes, public.students, public.progress, public.assignments,
  public.completions, public.class_messages, public.sessions
from public, anon, authenticated;

-- سياسة تقييدية: تمنع أي وصول مباشر حتى لو مُنحت صلاحية جدول بالخطأ لاحقًا.
-- دوال RPC أدناه تعمل بصلاحية مالكها فتتجاوز هذا المنع بعد التحقق بنفسها.
drop policy if exists deny_direct_access on public.classes;
create policy deny_direct_access on public.classes
  as restrictive for all to anon, authenticated
  using (false) with check (false);

drop policy if exists deny_direct_access on public.students;
create policy deny_direct_access on public.students
  as restrictive for all to anon, authenticated
  using (false) with check (false);

drop policy if exists deny_direct_access on public.progress;
create policy deny_direct_access on public.progress
  as restrictive for all to anon, authenticated
  using (false) with check (false);

drop policy if exists deny_direct_access on public.assignments;
create policy deny_direct_access on public.assignments
  as restrictive for all to anon, authenticated
  using (false) with check (false);

drop policy if exists deny_direct_access on public.completions;
create policy deny_direct_access on public.completions
  as restrictive for all to anon, authenticated
  using (false) with check (false);

drop policy if exists deny_direct_access on public.class_messages;
create policy deny_direct_access on public.class_messages
  as restrictive for all to anon, authenticated
  using (false) with check (false);

drop policy if exists deny_direct_access on public.sessions;
create policy deny_direct_access on public.sessions
  as restrictive for all to anon, authenticated
  using (false) with check (false);

-- ============================================================================
-- دوال مساعدة خاصة (لا تُمنح للمفتاح العام)
-- ============================================================================

create or replace function private.normalize_code(p_code text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
$$;

create or replace function private.normalize_name(p_name text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')));
$$;

-- تجزئة كلمة المرور بـ bcrypt مع ملح عشوائي لكل كلمة
create or replace function private.hash_password(p_password text)
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select extensions.crypt(p_password, extensions.gen_salt('bf', 10));
$$;

create or replace function private.password_matches(p_password text, p_hash text)
returns boolean
language sql
stable
set search_path = public, extensions
as $$
  select p_hash is not null
     and extensions.crypt(coalesce(p_password, ''), p_hash) = p_hash;
$$;

create or replace function private.token_hash(p_token text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- توليد رمز فصل فريد بلا أحرف ملتبسة (لا I ولا L ولا O ولا 0 ولا 1)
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
create or replace function private.require_active_student(p_token text)
returns public.students
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_session public.sessions := private.require_session(p_token, 'student');
  v_student public.students;
begin
  select st.* into v_student
  from public.students st
  where st.id = v_session.student_id;

  if not found or v_student.status <> 'active' then
    raise exception 'حسابك بانتظار موافقة المعلمة على انضمامك للفصل'
      using errcode = '28000';
  end if;

  return v_student;
end;
$$;

-- التحقق أن الجلسة لمعلمة وإرجاع صف فصلها
create or replace function private.require_teacher_class(p_token text)
returns public.classes
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  v_session public.sessions := private.require_session(p_token, 'teacher');
  v_class public.classes;
begin
  select c.* into v_class
  from public.classes c
  where c.id = v_session.class_id;

  if not found then
    raise exception 'الفصل غير موجود' using errcode = '28000';
  end if;

  return v_class;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.normalize_code(text) from public, anon, authenticated;
revoke all on function private.normalize_name(text) from public, anon, authenticated;
revoke all on function private.hash_password(text) from public, anon, authenticated;
revoke all on function private.password_matches(text, text) from public, anon, authenticated;
revoke all on function private.token_hash(text) from public, anon, authenticated;
revoke all on function private.generate_class_code() from public, anon, authenticated;
revoke all on function private.create_session(uuid, uuid, text, interval) from public, anon, authenticated;
revoke all on function private.require_session(text, text) from public, anon, authenticated;
revoke all on function private.require_active_student(text) from public, anon, authenticated;
revoke all on function private.require_teacher_class(text) from public, anon, authenticated;

-- ============================================================================
-- دوال RPC العامة (المسموح للمفتاح العام anon بتنفيذها فقط)
-- ============================================================================

