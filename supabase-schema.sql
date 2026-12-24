-- ============================================================================
-- ATHEER LABS — جداول «فصلي» في Supabase
-- © 2026 أثير محمد عبدالله قاسم — ATHEER LABS
--
-- طريقة الاستخدام: الصقي هذا الملف مرة واحدة في Supabase SQL Editor ثم Run.
-- الملف قابل لإعادة التشغيل دون حذف البيانات (لا توجد أوامر DROP للجداول).
--
-- نموذج الحماية:
--   * لا وصول مباشر إلى الجداول بالمفتاح العام anon إطلاقًا:
--     RLS مفعّل، وصلاحيات الجداول مسحوبة، وسياسة تقييدية تمنع anon
--     وauthenticated من أي عملية مباشرة.
--   * كل العمليات عبر دوال RPC محددة فقط (SECURITY DEFINER)، تتحقق من
--     رمز الفصل + الاسم + كلمة المرور، أو من جلسة مؤقتة بعد تسجيل الدخول.
--   * كلمات المرور لا تُحفظ نصًا صريحًا أبدًا؛ تُجزّأ بـ bcrypt عبر pgcrypto.
--   * رموز الجلسات لا تُحفظ نصًا صريحًا؛ تُحفظ بصمتها SHA-256 فقط.
--   * الطالبة المنضمة حديثًا تكون «قيد الموافقة» (pending) ولا ترى التمارين
--     أو الرسائل حتى توافق المعلمة، حمايةً من انضمام غريبة لو تسرّب الرمز.
--   * رمز الفصل بصيغة ATH-XXXXXX (ستة أحرف) أقوى من أربعة أحرف؛
--     حدّثي نص التلميح في الواجهة عند الربط.
--   * لا تستخدمي مفتاح service_role في الواجهة أبدًا؛ المفتاح العام anon فقط.
--
-- حدود صادقة:
--   * إنشاء فصل متاح عبر RPC لأي زائرة تعرف رابط المشروع والمفتاح العام
--     (وهما ظاهران في المتصفح بطبيعتهما)، فقد يحدث إنشاء فصول عبثية.
--     التخفيف الحالي: حدود على الأحجام والأعداد وقفل تسجيل الدخول بعد
--     محاولات فاشلة. الحل الأقوى لاحقًا: حساب معلمة عبر Supabase Auth
--     أو تقييد إنشاء الفصول من لوحة Supabase فقط.
--   * لا توجد استعادة كلمة مرور بالبريد (لا نجمع بريدًا أصلًا)؛ المعلمة
--     تستطيع إعادة تعيين كلمة مرور طالبة من لوحتها.
-- ============================================================================

begin;

-- امتداد التجزئة والعشوائية الآمنة (في مخطط extensions كما هو معتاد في Supabase)
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- مخطط خاص للدوال المساعدة: لا يصل إليه المفتاح العام
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ============================================================================
-- الجداول
-- ============================================================================

-- الفصول: رمز فريد + بصمة كلمة مرور المعلمة
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    check (code ~ '^ATH-[A-HJKMNP-Z2-9]{6}$'),
  name text not null
    check (char_length(btrim(name)) between 2 and 80),
  teacher_password_hash text not null,
  failed_teacher_login_count integer not null default 0
    check (failed_teacher_login_count >= 0),
  teacher_locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- الطالبات: اسم عرض + بصمة كلمة مرور فقط، دون بريد أو جوال أو صورة
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  display_name text not null
    check (char_length(btrim(display_name)) between 2 and 60),
  normalized_name text generated always as
    (lower(btrim(regexp_replace(display_name, '\s+', ' ', 'g')))) stored,
  password_hash text not null,
  status text not null default 'pending'
    check (status in ('pending', 'active')),
  failed_login_count integer not null default 0
    check (failed_login_count >= 0),
  locked_until timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, normalized_name),
  unique (id, class_id)
);

-- تقدم كل طالبة: نجوم وأفضل نتيجة وملخص مهارات
create table if not exists public.progress (
  student_id uuid primary key
    references public.students (id) on delete cascade,
  stars integer not null default 0 check (stars >= 0),
  best_score integer check (best_score between 0 and 100),
  skill_summary jsonb not null default '{}'::jsonb
    check (jsonb_typeof(skill_summary) = 'object'),
  last_activity_at timestamptz,
  updated_at timestamptz not null default now()
);

-- التمارين التي تنزّلها المعلمة لفصلها
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 2 and 120),
  topic text not null check (topic in (
    'حساب ونسب', 'جبر ومعادلات', 'هندسة', 'إحصاء واحتمال',
    'مقارنة كميات', 'متتابعات وأنماط', 'محاكاة شاملة'
  )),
  question_count integer not null default 10
    check (question_count between 1 and 100),
  due_date date,
  created_at timestamptz not null default now(),
  unique (id, class_id)
);

-- إنجاز الطالبة لتمرين؛ المفاتيح المركبة تضمن أن التمرين والطالبة من فصل واحد
create table if not exists public.completions (
  student_id uuid not null,
  assignment_id uuid not null,
  class_id uuid not null,
  done_at timestamptz not null default now(),
  primary key (student_id, assignment_id),
  foreign key (student_id, class_id)
    references public.students (id, class_id) on delete cascade,
  foreign key (assignment_id, class_id)
    references public.assignments (id, class_id) on delete cascade
);

-- رسائل التشجيع: student_id فارغ يعني كل طالبات الفصل
create table if not exists public.class_messages (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid,
  body text not null
    check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now(),
  foreign key (student_id, class_id)
    references public.students (id, class_id) on delete cascade
);

-- الجلسات المؤقتة بعد تسجيل الدخول: تُحفظ بصمة الرمز فقط لا الرمز نفسه
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid,
  role text not null check (role in ('teacher', 'student')),
  token_hash text not null unique
    check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at),
  check (
    (role = 'teacher' and student_id is null)
    or (role = 'student' and student_id is not null)
  ),
  foreign key (student_id, class_id)
    references public.students (id, class_id) on delete cascade
);

create index if not exists students_class_status_idx
  on public.students (class_id, status);
create index if not exists assignments_class_due_idx
  on public.assignments (class_id, due_date);
create index if not exists completions_assignment_idx
  on public.completions (assignment_id);
create index if not exists class_messages_class_created_idx
  on public.class_messages (class_id, created_at desc);
create index if not exists sessions_expires_idx
  on public.sessions (expires_at);

comment on table public.classes is 'فصول ATHEER LABS: رمز فصل وبصمة كلمة مرور المعلمة';
comment on table public.students is 'طالبات باسم عرض وبصمة كلمة مرور فقط، دون بيانات تواصل';
comment on table public.progress is 'تقدم الطالبة: نجوم وأفضل نتيجة وملخص مهارات';
comment on table public.assignments is 'تمارين تنزّلها المعلمة لفصلها';
comment on table public.completions is 'إنجاز الطالبات للتمارين';
comment on table public.class_messages is 'رسائل تشجيع للفصل كله أو لطالبة محددة';
comment on table public.sessions is 'جلسات مؤقتة ببصمة رمز فقط';

-- تحديث updated_at تلقائيًا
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

-- إنشاء فصل جديد بكلمة مرور معلمة؛ يرجع رمز الفصل وجلسة معلمة ليوم واحد
create or replace function public.create_class(
  p_class_name text,
  p_teacher_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes;
begin
  if char_length(btrim(coalesce(p_class_name, ''))) not between 2 and 80 then
    raise exception 'اكتبي اسم الفصل (حرفان إلى 80 حرفًا)' using errcode = '22023';
  end if;
  if char_length(coalesce(p_teacher_password, '')) < 8
     or octet_length(coalesce(p_teacher_password, '')) > 72 then
    raise exception 'كلمة مرور المعلمة: 8 أحرف على الأقل، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;

  insert into public.classes (code, name, teacher_password_hash)
  values (
    private.generate_class_code(),
    btrim(p_class_name),
    private.hash_password(p_teacher_password)
  )
  returning * into v_class;

  return jsonb_build_object(
    'ok', true,
    'class', jsonb_build_object(
      'id', v_class.id, 'code', v_class.code, 'name', v_class.name
    )
  ) || private.create_session(v_class.id, null, 'teacher', interval '1 day');
end;
$$;

-- تسجيل دخول المعلمة برمز الفصل وكلمة مرورها
-- يرجع ok=false عند الخطأ بدل رفع استثناء حتى يُحفظ عدّاد المحاولات الفاشلة
create or replace function public.teacher_login(
  p_class_code text,
  p_teacher_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes;
begin
  select c.* into v_class
  from public.classes c
  where c.code = private.normalize_code(p_class_code);

  if not found then
    perform extensions.crypt(coalesce(p_teacher_password, ''), extensions.gen_salt('bf', 10));
    return jsonb_build_object('ok', false, 'error', 'رمز الفصل أو كلمة المرور غير صحيحة');
  end if;

  if v_class.teacher_locked_until is not null and v_class.teacher_locked_until > now() then
    return jsonb_build_object('ok', false,
      'error', 'توقفت محاولات الدخول مؤقتًا بعد محاولات فاشلة؛ حاولي بعد قليل');
  end if;

  if not private.password_matches(p_teacher_password, v_class.teacher_password_hash) then
    update public.classes
       set failed_teacher_login_count = failed_teacher_login_count + 1,
           teacher_locked_until = case
             when failed_teacher_login_count + 1 >= 5
             then now() + interval '15 minutes'
             else teacher_locked_until
           end
     where id = v_class.id;
    return jsonb_build_object('ok', false, 'error', 'رمز الفصل أو كلمة المرور غير صحيحة');
  end if;

  update public.classes
     set failed_teacher_login_count = 0, teacher_locked_until = null
   where id = v_class.id;

  return jsonb_build_object(
    'ok', true,
    'class', jsonb_build_object(
      'id', v_class.id, 'code', v_class.code, 'name', v_class.name
    )
  ) || private.create_session(v_class.id, null, 'teacher', interval '1 day');
end;
$$;

-- انضمام طالبة برمز الفصل واسمها وكلمة مرور تختارها؛ تبقى قيد موافقة المعلمة
create or replace function public.join_class(
  p_class_code text,
  p_display_name text,
  p_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes;
  v_student public.students;
begin
  select c.* into v_class
  from public.classes c
  where c.code = private.normalize_code(p_class_code);

  if not found then
    raise exception 'رمز الفصل غير صحيح؛ تأكدي من الرمز الذي أعطتك إياه معلمتك'
      using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 2 and 60 then
    raise exception 'اكتبي اسمك (حرفان إلى 60 حرفًا)' using errcode = '22023';
  end if;
  if char_length(coalesce(p_password, '')) < 6
     or octet_length(coalesce(p_password, '')) > 72 then
    raise exception 'كلمة المرور: 6 أحرف على الأقل للمعمل فقط، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;
  if (select count(*) from public.students st where st.class_id = v_class.id) >= 200 then
    raise exception 'اكتمل عدد طالبات هذا الفصل؛ راجعي معلمتك' using errcode = '22023';
  end if;

  begin
    insert into public.students (class_id, display_name, password_hash)
    values (v_class.id, btrim(p_display_name), private.hash_password(p_password))
    returning * into v_student;
  exception when unique_violation then
    raise exception 'هذا الاسم مسجل في الفصل من قبل؛ سجّلي الدخول بدل الانضمام'
      using errcode = '22023';
  end;

  insert into public.progress (student_id) values (v_student.id);

  return jsonb_build_object(
    'ok', true,
    'status', v_student.status,
    'class', jsonb_build_object(
      'id', v_class.id, 'code', v_class.code, 'name', v_class.name
    ),
    'student', jsonb_build_object(
      'id', v_student.id, 'display_name', v_student.display_name
    )
  ) || private.create_session(v_class.id, v_student.id, 'student', interval '30 days');
end;
$$;

-- تسجيل دخول طالبة برمز الفصل واسمها وكلمة مرورها
create or replace function public.student_login(
  p_class_code text,
  p_display_name text,
  p_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes;
  v_student public.students;
begin
  select c.* into v_class
  from public.classes c
  where c.code = private.normalize_code(p_class_code);

  if found then
    select st.* into v_student
    from public.students st
    where st.class_id = v_class.id
      and st.normalized_name = private.normalize_name(p_display_name);
  end if;

  if v_student.id is null then
    perform extensions.crypt(coalesce(p_password, ''), extensions.gen_salt('bf', 10));
    return jsonb_build_object('ok', false,
      'error', 'رمز الفصل أو الاسم أو كلمة المرور غير صحيحة');
  end if;

  if v_student.locked_until is not null and v_student.locked_until > now() then
    return jsonb_build_object('ok', false,
      'error', 'توقفت محاولات الدخول مؤقتًا بعد محاولات فاشلة؛ حاولي بعد قليل');
  end if;

  if not private.password_matches(p_password, v_student.password_hash) then
    update public.students
       set failed_login_count = failed_login_count + 1,
           locked_until = case
             when failed_login_count + 1 >= 5
             then now() + interval '15 minutes'
             else locked_until
           end
     where id = v_student.id;
    return jsonb_build_object('ok', false,
      'error', 'رمز الفصل أو الاسم أو كلمة المرور غير صحيحة');
  end if;

  update public.students
     set failed_login_count = 0, locked_until = null
   where id = v_student.id;

  return jsonb_build_object(
    'ok', true,
    'status', v_student.status,
    'class', jsonb_build_object(
      'id', v_class.id, 'code', v_class.code, 'name', v_class.name
    ),
    'student', jsonb_build_object(
      'id', v_student.id, 'display_name', v_student.display_name
    )
  ) || private.create_session(v_class.id, v_student.id, 'student', interval '30 days');
end;
$$;

-- إنهاء الجلسة الحالية (معلمة أو طالبة)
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
create or replace function public.get_student_dashboard(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_session public.sessions := private.require_session(p_session_token, 'student');
  v_student public.students;
  v_class public.classes;
begin
  select st.* into v_student from public.students st where st.id = v_session.student_id;
  select c.* into v_class from public.classes c where c.id = v_session.class_id;

  if v_student.status <> 'active' then
    return jsonb_build_object(
      'ok', true,
      'status', v_student.status,
      'class', jsonb_build_object('id', v_class.id, 'code', v_class.code, 'name', v_class.name),
      'student', jsonb_build_object('id', v_student.id, 'display_name', v_student.display_name)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', v_student.status,
    'class', jsonb_build_object('id', v_class.id, 'code', v_class.code, 'name', v_class.name),
    'student', jsonb_build_object('id', v_student.id, 'display_name', v_student.display_name),
    'progress', (
      select jsonb_build_object(
        'stars', p.stars,
        'best_score', p.best_score,
        'skill_summary', p.skill_summary,
        'last_activity_at', p.last_activity_at
      )
      from public.progress p
      where p.student_id = v_student.id
    ),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'title', a.title,
        'topic', a.topic,
        'question_count', a.question_count,
        'due_date', a.due_date,
        'done', cp.student_id is not null,
        'done_at', cp.done_at
      ) order by a.due_date nulls last, a.created_at)
      from public.assignments a
      left join public.completions cp
        on cp.assignment_id = a.id and cp.student_id = v_student.id
      where a.class_id = v_class.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'body', m.body, 'created_at', m.created_at,
        'to_all', m.student_id is null
      ) order by m.created_at desc)
      from (
        select * from public.class_messages
        where class_id = v_class.id
          and (student_id is null or student_id = v_student.id)
        order by created_at desc
        limit 100
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

-- تسجيل نتيجة محاكاة: تُحدّث أفضل نتيجة فقط ولا تنقصها
create or replace function public.record_simulation_result(
  p_session_token text,
  p_score integer
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
  v_progress public.progress;
begin
  if p_score is null or p_score not between 0 and 100 then
    raise exception 'النتيجة يجب أن تكون بين 0 و100' using errcode = '22023';
  end if;

  insert into public.progress (student_id, best_score, last_activity_at)
  values (v_student.id, p_score, now())
  on conflict (student_id) do update
     set best_score = greatest(coalesce(progress.best_score, 0), excluded.best_score),
         last_activity_at = now()
  returning * into v_progress;

  return jsonb_build_object(
    'ok', true, 'stars', v_progress.stars, 'best_score', v_progress.best_score
  );
end;
$$;

-- تسجيل إنجاز تمرين أو إلغاؤه؛ نجمة واحدة لكل تمرين منجز
create or replace function public.set_assignment_completion(
  p_session_token text,
  p_assignment_id uuid,
  p_done boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
  v_changed integer := 0;
  v_progress public.progress;
begin
  if not exists (
    select 1 from public.assignments a
    where a.id = p_assignment_id and a.class_id = v_student.class_id
  ) then
    raise exception 'التمرين غير موجود في فصلك' using errcode = '22023';
  end if;

  insert into public.progress (student_id) values (v_student.id)
  on conflict (student_id) do nothing;

  if coalesce(p_done, false) then
    insert into public.completions (student_id, assignment_id, class_id)
    values (v_student.id, p_assignment_id, v_student.class_id)
    on conflict (student_id, assignment_id) do nothing;
    get diagnostics v_changed = row_count;
    update public.progress
       set stars = stars + v_changed, last_activity_at = now()
     where student_id = v_student.id
    returning * into v_progress;
  else
    delete from public.completions
     where student_id = v_student.id and assignment_id = p_assignment_id;
    get diagnostics v_changed = row_count;
    update public.progress
       set stars = greatest(0, stars - v_changed), last_activity_at = now()
     where student_id = v_student.id
    returning * into v_progress;
  end if;

  return jsonb_build_object(
    'ok', true,
    'done', coalesce(p_done, false),
    'stars', v_progress.stars
  );
end;
$$;

-- حفظ ملخص إتقان المهارات من معمل القدرات (كائن JSON صغير فقط)
create or replace function public.save_skill_summary(
  p_session_token text,
  p_skill_summary jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students := private.require_active_student(p_session_token);
begin
  if p_skill_summary is null
     or jsonb_typeof(p_skill_summary) <> 'object'
     or pg_column_size(p_skill_summary) > 16384 then
    raise exception 'ملخص المهارات غير صالح أو كبير جدًا' using errcode = '22023';
  end if;

  insert into public.progress (student_id, skill_summary, last_activity_at)
  values (v_student.id, p_skill_summary, now())
  on conflict (student_id) do update
     set skill_summary = excluded.skill_summary, last_activity_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

-- تغيير الطالبة كلمة مرورها؛ تُلغى جلساتها الأخرى
create or replace function public.change_student_password(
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
  v_student public.students := private.require_active_student(p_session_token);
begin
  if not private.password_matches(p_current_password, v_student.password_hash) then
    raise exception 'كلمة المرور الحالية غير صحيحة' using errcode = '28000';
  end if;
  if char_length(coalesce(p_new_password, '')) < 6
     or octet_length(coalesce(p_new_password, '')) > 72 then
    raise exception 'كلمة المرور الجديدة: 6 أحرف على الأقل، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;

  update public.students
     set password_hash = private.hash_password(p_new_password),
         failed_login_count = 0, locked_until = null
   where id = v_student.id;

  update public.sessions
     set revoked_at = now()
   where student_id = v_student.id
     and role = 'student'
     and revoked_at is null
     and token_hash <> private.token_hash(p_session_token);

  return jsonb_build_object('ok', true);
end;
$$;

-- لوحة المعلمة: طالبات فصلها وتقدمهن وتمارينها ورسائلها فقط
create or replace function public.get_teacher_dashboard(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
begin
  return jsonb_build_object(
    'ok', true,
    'class', jsonb_build_object('id', v_class.id, 'code', v_class.code, 'name', v_class.name),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', st.id,
        'display_name', st.display_name,
        'status', st.status,
        'stars', coalesce(p.stars, 0),
        'best_score', p.best_score,
        'skill_summary', coalesce(p.skill_summary, '{}'::jsonb),
        'last_activity_at', p.last_activity_at,
        'completed_assignments', (
          select count(*) from public.completions cp where cp.student_id = st.id
        ),
        'created_at', st.created_at
      ) order by st.status, st.display_name)
      from public.students st
      left join public.progress p on p.student_id = st.id
      where st.class_id = v_class.id
    ), '[]'::jsonb),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'title', a.title, 'topic', a.topic,
        'question_count', a.question_count, 'due_date', a.due_date,
        'created_at', a.created_at
      ) order by a.due_date nulls last, a.created_at)
      from public.assignments a
      where a.class_id = v_class.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'student_id', m.student_id, 'body', m.body,
        'created_at', m.created_at
      ) order by m.created_at desc)
      from (
        select * from public.class_messages
        where class_id = v_class.id
        order by created_at desc
        limit 200
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

-- تنزيل تمرين جديد لفصل المعلمة
create or replace function public.create_assignment(
  p_session_token text,
  p_title text,
  p_topic text,
  p_question_count integer default 10,
  p_due_date date default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_assignment public.assignments;
begin
  if (select count(*) from public.assignments a where a.class_id = v_class.id) >= 500 then
    raise exception 'بلغتِ حد تمارين هذا الفصل' using errcode = '22023';
  end if;

  insert into public.assignments (class_id, title, topic, question_count, due_date)
  values (
    v_class.id, btrim(coalesce(p_title, '')), p_topic,
    coalesce(p_question_count, 10), p_due_date
  )
  returning * into v_assignment;

  return jsonb_build_object('ok', true, 'assignment', jsonb_build_object(
    'id', v_assignment.id, 'title', v_assignment.title, 'topic', v_assignment.topic,
    'question_count', v_assignment.question_count, 'due_date', v_assignment.due_date
  ));
end;
$$;

-- حذف تمرين من فصل المعلمة (تُحذف إنجازاته تبعًا له)
create or replace function public.delete_assignment(
  p_session_token text,
  p_assignment_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_changed integer;
begin
  delete from public.assignments
   where id = p_assignment_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- إرسال رسالة تشجيع للفصل كله (p_student_id فارغ) أو لطالبة محددة
create or replace function public.send_message(
  p_session_token text,
  p_body text,
  p_student_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_message public.class_messages;
begin
  if p_student_id is not null and not exists (
    select 1 from public.students st
    where st.id = p_student_id and st.class_id = v_class.id
  ) then
    raise exception 'الطالبة غير موجودة في فصلك' using errcode = '22023';
  end if;
  if (select count(*) from public.class_messages m where m.class_id = v_class.id) >= 2000 then
    raise exception 'بلغتِ حد رسائل هذا الفصل' using errcode = '22023';
  end if;

  insert into public.class_messages (class_id, student_id, body)
  values (v_class.id, p_student_id, btrim(coalesce(p_body, '')))
  returning * into v_message;

  return jsonb_build_object('ok', true, 'message', jsonb_build_object(
    'id', v_message.id, 'student_id', v_message.student_id,
    'body', v_message.body, 'created_at', v_message.created_at
  ));
end;
$$;

-- موافقة المعلمة على انضمام طالبة
create or replace function public.approve_student(
  p_session_token text,
  p_student_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_changed integer;
begin
  update public.students
     set status = 'active', approved_at = coalesce(approved_at, now())
   where id = p_student_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- حذف طالبة وكل بياناتها نهائيًا (أو رفض انضمامها)
create or replace function public.delete_student(
  p_session_token text,
  p_student_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_changed integer;
begin
  delete from public.students
   where id = p_student_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- إعادة تعيين كلمة مرور طالبة نسيتها؛ تُلغى جلساتها كلها
create or replace function public.reset_student_password(
  p_session_token text,
  p_student_id uuid,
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
  v_changed integer;
begin
  if char_length(coalesce(p_new_password, '')) < 6
     or octet_length(coalesce(p_new_password, '')) > 72 then
    raise exception 'كلمة المرور الجديدة: 6 أحرف على الأقل، و72 بايت كحد أقصى'
      using errcode = '22023';
  end if;

  update public.students
     set password_hash = private.hash_password(p_new_password),
         failed_login_count = 0, locked_until = null
   where id = p_student_id and class_id = v_class.id;
  get diagnostics v_changed = row_count;

  if v_changed > 0 then
    update public.sessions
       set revoked_at = now()
     where student_id = p_student_id and role = 'student' and revoked_at is null;
  end if;

  return jsonb_build_object('ok', v_changed > 0);
end;
$$;

-- تغيير رمز الفصل عند تسرّبه؛ جلسات الطالبات الحالية تبقى صالحة
create or replace function public.rotate_class_code(p_session_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_class public.classes := private.require_teacher_class(p_session_token);
  v_code text := private.generate_class_code();
begin
  update public.classes set code = v_code where id = v_class.id;
  return jsonb_build_object('ok', true, 'code', v_code);
end;
$$;

-- تغيير كلمة مرور المعلمة؛ تُلغى جلسات المعلمة الأخرى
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

revoke all on function public.create_class(text, text) from public, authenticated;
revoke all on function public.teacher_login(text, text) from public, authenticated;
revoke all on function public.join_class(text, text, text) from public, authenticated;
revoke all on function public.student_login(text, text, text) from public, authenticated;
revoke all on function public.logout(text) from public, authenticated;
revoke all on function public.get_student_dashboard(text) from public, authenticated;
revoke all on function public.record_simulation_result(text, integer) from public, authenticated;
revoke all on function public.set_assignment_completion(text, uuid, boolean) from public, authenticated;
revoke all on function public.save_skill_summary(text, jsonb) from public, authenticated;
revoke all on function public.change_student_password(text, text, text) from public, authenticated;
revoke all on function public.get_teacher_dashboard(text) from public, authenticated;
revoke all on function public.create_assignment(text, text, text, integer, date) from public, authenticated;
revoke all on function public.delete_assignment(text, uuid) from public, authenticated;
revoke all on function public.send_message(text, text, uuid) from public, authenticated;
revoke all on function public.approve_student(text, uuid) from public, authenticated;
revoke all on function public.delete_student(text, uuid) from public, authenticated;
revoke all on function public.reset_student_password(text, uuid, text) from public, authenticated;
revoke all on function public.rotate_class_code(text) from public, authenticated;
revoke all on function public.change_teacher_password(text, text, text) from public, authenticated;

grant execute on function public.create_class(text, text) to anon;
grant execute on function public.teacher_login(text, text) to anon;
grant execute on function public.join_class(text, text, text) to anon;
grant execute on function public.student_login(text, text, text) to anon;
grant execute on function public.logout(text) to anon;
grant execute on function public.get_student_dashboard(text) to anon;
grant execute on function public.record_simulation_result(text, integer) to anon;
grant execute on function public.set_assignment_completion(text, uuid, boolean) to anon;
grant execute on function public.save_skill_summary(text, jsonb) to anon;
grant execute on function public.change_student_password(text, text, text) to anon;
grant execute on function public.get_teacher_dashboard(text) to anon;
grant execute on function public.create_assignment(text, text, text, integer, date) to anon;
grant execute on function public.delete_assignment(text, uuid) to anon;
grant execute on function public.send_message(text, text, uuid) to anon;
grant execute on function public.approve_student(text, uuid) to anon;
grant execute on function public.delete_student(text, uuid) to anon;
grant execute on function public.reset_student_password(text, uuid, text) to anon;
grant execute on function public.rotate_class_code(text) to anon;
grant execute on function public.change_teacher_password(text, text, text) to anon;

commit;

-- ============================================================================
-- فحص اختياري بعد التشغيل (انسخيه وحده في SQL Editor إن رغبتِ):
--
--   select tablename, rowsecurity from pg_tables
--    where schemaname = 'public'
--      and tablename in ('classes','students','progress','assignments',
--                        'completions','messages','sessions');
--
--   select schemaname, tablename, policyname, permissive, roles, cmd
--     from pg_policies where schemaname = 'public';
--
-- أمثلة استدعاء من الواجهة عبر supabase-js (بالمفتاح العام anon فقط):
--   supabase.rpc('create_class', { p_class_name: 'قدرات كمي', p_teacher_password: '...' })
--   supabase.rpc('join_class',   { p_class_code: 'ATH-XXXXXX', p_display_name: 'سارة', p_password: '...' })
--   supabase.rpc('student_login',{ p_class_code: 'ATH-XXXXXX', p_display_name: 'سارة', p_password: '...' })
-- ثم يُمرَّر session_token الراجع إلى بقية الدوال، ويُحفظ في ذاكرة الصفحة
-- أو sessionStorage فقط، لا في localStorage الدائم.
-- ============================================================================
