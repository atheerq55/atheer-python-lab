begin;
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('create_class','teacher_login','join_class','student_login','logout','get_student_dashboard','record_simulation_result','set_assignment_completion','save_skill_summary','change_student_password','get_teacher_dashboard','create_assignment','delete_assignment','send_message','approve_student','delete_student','reset_student_password','rotate_class_code','change_teacher_password')
  loop
    execute format('revoke all on function %s from public, authenticated', r.sig);
    execute format('grant execute on function %s to anon', r.sig);
  end loop;
end $$;
commit;
