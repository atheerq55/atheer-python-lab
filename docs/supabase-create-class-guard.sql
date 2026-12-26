-- ATHEER LABS — تقييد إنشاء الفصول السحابية بتحقق خادمي (قالب بلا أي سر)
-- الحالة: جاهز للتنفيذ بيد أثير في Supabase SQL Editor، غير منفّذ بعد.
-- الواجهة ترسل p_create_code فقط إذا مُلئ حقل «رمز إنشاء المعلم»؛
-- حتى تنفيذ هذا القالب يبقى الإنشاء الحالي بالمعاملين كما هو.
-- لا تضع الرمز الحقيقي في هذا الملف ولا في المستودع ولا في المحادثة.
-- الخطوات والقرارات والتراجع: docs/supabase-class-guard.md

-- ============================================================
-- 0) فحص أولًا (قراءة فقط): التوقيع والجسم الفعليان قبل أي تعديل
-- ============================================================
-- select p.proname, pg_get_function_identity_arguments(p.oid) as args,
--        pg_get_functiondef(p.oid) as definition
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public' and p.proname = 'create_class';
-- احفظ التعريف الحالي خارج المستودع للتراجع. إن اختلف التوقيع عن
-- (text, text) عدّل هذا القالب على الفعلي قبل التنفيذ.

create extension if not exists pgcrypto;

-- ============================================================
-- 1) جدول سر الإنشاء (صف واحد، hash فقط، لا وصول من العميل)
-- ============================================================
create table if not exists public.app_secrets (
  id int primary key check (id = 1),
  teacher_create_code_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated, public;
-- لا سياسات RLS = لا وصول من العميل إطلاقًا؛ الدوال security definer فقط تقرأه.

-- ============================================================
-- 2) ضبط السر — يُفعَّل داخل SQL Editor فقط ثم يُمحى النص من المحرر
--    الرمز: طويل عشوائي (16+ حرفًا) يختاره أثير ويحفظه في مدير كلمات مروره.
-- ============================================================
-- insert into public.app_secrets (id, teacher_create_code_hash)
-- values (1, crypt('CHANGE_ME_LONG_RANDOM_CODE', gen_salt('bf')))
-- on conflict (id) do update
--   set teacher_create_code_hash = excluded.teacher_create_code_hash,
--       updated_at = now();

-- ============================================================
-- 3) دالة تحقق داخلية (بلا منح تنفيذ لأي دور عميل)
-- ============================================================
create or replace function public.check_teacher_create_code(p_code text)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from public.app_secrets
    where id = 1
      and teacher_create_code_hash = crypt(coalesce(p_code,''), teacher_create_code_hash)
  );
$$;
revoke all on function public.check_teacher_create_code(text) from anon, authenticated, public;

-- ============================================================
-- 4) نسخة create_class الجديدة بثلاثة معاملات
--    انسخ جسم الدالة الحالية حرفيًا من خطوة الفحص، وأضف التحقق أول الجسم.
--    p_create_code بقيمة افتراضية فارغة: الاستدعاء القديم بمعاملين يصل
--    هنا بعد حذف النسخة القديمة فيُرفض لغياب الرمز — وهذا مقصود.
-- ============================================================
-- create or replace function public.create_class(
--   p_class_name text,
--   p_teacher_password text,
--   p_create_code text default null
-- ) returns jsonb  -- عدّل نوع الإرجاع ليطابق الدالة الحالية فعليًا
-- language plpgsql
-- security definer
-- set search_path = public, extensions
-- as $$
-- begin
--   if not public.check_teacher_create_code(p_create_code) then
--     return jsonb_build_object('ok', false, 'error', 'رمز إنشاء المعلم غير صحيح');
--   end if;
--   -- ... بقية جسم create_class الحالي كما هو حرفيًا ...
-- end;
-- $$;
-- grant execute on function public.create_class(text, text, text) to anon;

-- ============================================================
-- 5) إغلاق الثغرة: حذف النسخة القديمة ذات المعاملين
--    (بقاؤها = تجاوز كامل للرمز باستدعائها مباشرة)
-- ============================================================
-- revoke execute on function public.create_class(text, text) from anon, authenticated, public;
-- drop function if exists public.create_class(text, text);

-- ============================================================
-- 6) تحديد معدل المحاولات (اختياري موصى به)
--    جدول محاولات فاشلة + حظر مؤقت بعد 5 محاولات فاشلة خلال ساعة
--    من نفس المصدر، يُفحص داخل create_class قبل التحقق من الرمز.
--    يُصمَّم على ما يتيحه المشروع فعليًا (لا يوجد عنوان IP موثوق
--    داخل كل RPC بالضرورة)؛ بديل أبسط: رمز طويل عشوائي + مراقبة.
-- ============================================================

-- ============================================================
-- 7) الاحتفاظ والحذف الآلي — مقترح قيد الاعتماد، غير منفّذ
--    المقترح: فصل بلا نشاط 12 شهرًا يُحذف (بعد تنبيه المعلم وتصدير)،
--    طلبات انضمام غير معتمدة 90 يومًا، سجل نشاط 12 شهرًا.
--    لا تُكتب دالة حذف قبل فحص المخطط الفعلي:
-- ============================================================
-- select table_name from information_schema.tables
-- where table_schema = 'public' order by table_name;
-- select table_name, column_name, data_type from information_schema.columns
-- where table_schema = 'public' order by table_name, ordinal_position;
-- بعد معرفة الجداول/الأعمدة/علاقات الحذف المتسلسل: دالة تنظيف واحدة
-- تُجرَّب على فصل تجريبي، ثم تُجدول (pg_cron إن توفر في الخطة:
-- select * from pg_extension where extname = 'pg_cron';)
-- ولا يُعلن الحذف الآلي في PRIVACY.md/البوابة إلا بعد التحقق الفعلي.

-- ============================================================
-- التحقق بعد التنفيذ
-- أ) create_class دون رمز / برمز خاطئ من anon => رفض، ولا فصل يُنشأ.
-- ب) برمز صحيح من الواجهة => فصل يُنشأ ورمز ATH-XXXXXX يعمل للانضمام.
-- ج) join_class / student_login / teacher_login كما هي دون تغيير.
-- د) المعامل العامة دون أي تسجيل.
-- هـ) الاستدعاء المباشر بالمعاملين فقط => رفض (لا ثغرة قديمة).
