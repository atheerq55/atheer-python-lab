begin;
alter table public.sessions alter column student_id drop not null;
alter table public.sessions alter column class_id drop not null;
alter table public.students alter column class_id drop not null;
alter table public.assignments alter column class_id drop not null;
alter table public.completions alter column class_id drop not null;
alter table public.class_messages alter column class_id drop not null;
commit;
