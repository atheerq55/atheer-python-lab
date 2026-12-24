begin;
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
