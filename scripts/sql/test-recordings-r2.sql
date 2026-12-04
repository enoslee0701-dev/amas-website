-- R2 签名地址：签名算法（AWS 官方示例）与权限。事务内跑完回滚。
create temp table t_result(name text, ok boolean, detail text) on commit drop;
grant all on t_result to authenticated,anon;
do $$
declare oct uuid; nov uuid; adm uuid; p text:=gen_random_uuid()::text||'.m4a'; old text:=gen_random_uuid()::text||'.m4a'; u text; op text;
begin
 u:=amas_private.s3_presign('GET','examplebucket.s3.amazonaws.com','/test.txt','us-east-1','AKIAIOSFODNN7EXAMPLE','wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',86400,'2013-05-24T00:00:00Z');
 insert into t_result values('R1 matches the official AWS example',u like '%X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',u);
 select student_user_id into oct from public.submissions where cohort='10月班' and student_user_id is not null limit 1;
 select student_user_id into nov from public.submissions where cohort='11月班' and student_user_id is not null limit 1;
 select user_id into adm from public.user_roles where role='super_admin' and revoked_at is null limit 1;
 delete from vault.secrets where name='r2_recordings';
 perform set_config('request.jwt.claims',json_build_object('sub',adm,'aal','aal2','role','authenticated')::text,true);
 insert into t_result values('R2 not configured: falls back',public.recording_url(p,'PUT') is null,'');
 perform vault.create_secret('{"host":"example.invalid","bucket":"b","key":"k","secret":"s"}','r2_recordings');
 insert into public.class_recordings(cohort,course,path,store) values('10月班','测试',p,'r2'),('10月班','测试',old,'supabase');
 perform set_config('role','authenticated',true);
 insert into t_result values('R3 admin can upload and delete',public.recording_url(p,'PUT') like 'https://example.invalid/b/%' and public.recording_url(p,'DELETE') is not null,'');
 insert into t_result values('R4 older file stays on the old path',public.recording_url(old) is null,'');
 perform set_config('request.jwt.claims',json_build_object('sub',oct,'aal','aal1','role','authenticated')::text,true);
 insert into t_result values('R5 student of the class can listen',public.recording_url(p) like '%X-Amz-Expires=14400%','');
 foreach op in array array['PUT','DELETE'] loop
  begin perform public.recording_url(p,op); insert into t_result values('R6 student refused '||op,false,'allowed');
  exception when insufficient_privilege then insert into t_result values('R6 student refused '||op,true,''); end; end loop;
 begin perform count(*) from vault.decrypted_secrets; insert into t_result values('R7 student cannot read the key',false,'allowed');
 exception when insufficient_privilege then insert into t_result values('R7 student cannot read the key',true,''); end;
 perform set_config('request.jwt.claims',json_build_object('sub',nov,'aal','aal1','role','authenticated')::text,true);
 begin perform public.recording_url(p); insert into t_result values('R8 other class refused',false,'allowed');
 exception when insufficient_privilege then insert into t_result values('R8 other class refused',true,''); end;
 perform set_config('role','anon',true);
 begin perform public.recording_url(p); insert into t_result values('R9 anonymous refused',false,'allowed');
 exception when insufficient_privilege then insert into t_result values('R9 anonymous refused',true,''); end;
 perform set_config('role','postgres',true);
end $$;
insert into t_result select 'R0 all 10 checks ran',count(*)=10,count(*)::text from t_result;
select name, ok, detail from t_result order by name;
