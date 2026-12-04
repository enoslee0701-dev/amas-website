-- 课程录音权限测试：事务内跑完回滚。
create temp table t_result(name text, ok boolean, detail text) on commit drop;
grant all on t_result to authenticated,anon;
do $$
declare oct uuid; nov uuid; clerk uuid; adm uuid; n int; p text[]:=array[]::text[]; i int;
begin
 select user_id into clerk from amas_private.attendance_operators where revoked_at is null limit 1;
 select student_user_id into oct from public.submissions where cohort='10月班' and student_user_id is not null and student_user_id<>clerk limit 1;
 select student_user_id into nov from public.submissions where cohort='11月班' and student_user_id is not null limit 1;
 select user_id into adm from public.user_roles where role='super_admin' and revoked_at is null limit 1;
 if oct is null or nov is null or clerk is null or adm is null then raise exception 'fixture ids missing'; end if;
 for i in 1..3 loop p:=p||(gen_random_uuid()::text||'.m4a'); end loop;
 insert into storage.objects(bucket_id,name) select 'class-recordings',unnest(p);
 -- 管理员写入
 perform set_config('request.jwt.claims',json_build_object('sub',adm,'aal','aal2','role','authenticated')::text,true);
 perform set_config('role','authenticated',true);
 insert into public.class_recordings(cohort,course,lesson_no,path) values('10月班','测试教材',1,p[1]);
 insert into public.class_recordings(all_students,course,path) values(true,'测试教材',p[2]);
 insert into public.class_recordings(cohort,course,path,published) values('10月班','测试教材',p[3],false);
 select count(*) into n from storage.objects where name=any(p);
 insert into t_result values('C1 admin adds recordings and sees all files',n=3,n::text);
 insert into storage.objects(bucket_id,name) values('class-recordings',gen_random_uuid()::text||'.m4a');
 insert into t_result values('C2 admin can upload',true,'');
 -- 10月班学员
 perform set_config('request.jwt.claims',json_build_object('sub',oct,'aal','aal1','role','authenticated')::text,true);
 select count(*) into n from storage.objects where bucket_id='class-recordings';
 insert into t_result values('C3 cohort student: own class + all-students, not unpublished',n=2 and jsonb_array_length(public.my_recordings())=2,n::text);
 select count(*) into n from public.class_recordings;
 insert into t_result values('C4 student cannot read the table directly',n=0,n::text);
 begin insert into storage.objects(bucket_id,name) values('class-recordings',gen_random_uuid()::text||'.m4a'); insert into t_result values('C5 student cannot upload',false,'allowed');
 exception when insufficient_privilege then insert into t_result values('C5 student cannot upload',true,''); end;
 -- 考勤负责人也是学员
 perform set_config('request.jwt.claims',json_build_object('sub',clerk,'aal','aal1','role','authenticated')::text,true);
 n:=jsonb_array_length(public.my_recordings());
 insert into t_result values('C6 attendance clerk hears own class',n=2,n::text);
 -- 11月班学员
 perform set_config('request.jwt.claims',json_build_object('sub',nov,'aal','aal1','role','authenticated')::text,true);
 select count(*) into n from storage.objects where bucket_id='class-recordings';
 insert into t_result values('C7 other cohort: only all-students file',n=1 and jsonb_array_length(public.my_recordings())=1 and not public.can_hear_recording(p[1]),n::text);
 -- 非学员登录账号
 perform set_config('request.jwt.claims',json_build_object('sub',gen_random_uuid(),'aal','aal1','role','authenticated')::text,true);
 select count(*) into n from storage.objects where bucket_id='class-recordings';
 insert into t_result values('C8 signed-in non-student gets nothing',n=0 and public.my_recordings()='[]'::jsonb,n::text);
 -- 退学学员
 perform set_config('role','postgres',true);
 alter table public.student_records disable trigger user;
 update public.student_records set status='withdrawn' where user_id=oct;
 perform set_config('request.jwt.claims',json_build_object('sub',oct,'aal','aal1','role','authenticated')::text,true);
 perform set_config('role','authenticated',true);
 insert into t_result values('C9 withdrawn student loses access',public.my_recordings()='[]'::jsonb,'');
 -- 匿名
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 perform set_config('role','anon',true);
 select count(*) into n from storage.objects where bucket_id='class-recordings';
 insert into t_result values('C10 anonymous sees no files',n=0,n::text);
 begin perform public.my_recordings(); insert into t_result values('C11 anonymous cannot list',false,'allowed');
 exception when insufficient_privilege then insert into t_result values('C11 anonymous cannot list',true,''); end;
 perform set_config('role','postgres',true);
 insert into t_result select 'C12 bucket is private',not public,'' from storage.buckets where id='class-recordings';
end $$;
insert into t_result select 'C00 all 12 checks ran',count(*)=12,count(*)::text from t_result;
select name, ok, detail from t_result order by name;
