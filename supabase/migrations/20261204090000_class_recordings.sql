-- 课程录音复习（Enos 2026-12-04）：学员登录后回听上课录音。
-- 文件放私有桶 class-recordings，没有公开地址；只有「在册学员 + 录音开放给他的班级」能取到限时播放地址。
-- 判断依据是学籍记录而不是角色：考勤负责人同时也是学员，照样能听。上传 / 修改 / 删除限教务以上且两步验证。

create table public.class_recordings (
 id uuid primary key default gen_random_uuid(),
 all_students boolean not null default false,
 cohort text references public.submission_cohorts(name) on update cascade on delete set null,
 course text not null check (length(btrim(course)) between 1 and 60),
 lesson_no integer check (lesson_no between 1 and 200),
 lesson_part text not null default '' check (length(lesson_part) <= 30),
 title text not null default '' check (length(title) <= 100),
 held_on date,
 path text not null unique check (path ~ '^[0-9a-f-]{36}\.[a-z0-9]{2,4}$'),
 seconds integer check (seconds between 0 and 86400),
 bytes bigint check (bytes >= 0),
 published boolean not null default true,
 created_by uuid default auth.uid(),
 created_at timestamptz not null default now(),
 check (not all_students or cohort is null)
);
alter table public.class_recordings enable row level security;
revoke all on public.class_recordings from public,anon,authenticated;
grant select,insert,update,delete on public.class_recordings to authenticated;
create policy class_recordings_admin on public.class_recordings for all to authenticated
 using (public.is_admin_any(auth.uid()) and public.request_is_aal2())
 with check (public.is_admin_any(auth.uid()) and public.request_is_aal2());

-- 本人能听的录音（已退学、账号停用、未建学籍的一律没有）。
create function amas_private.recordings_for(p_user uuid) returns setof public.class_recordings
 language sql stable security definer set search_path='' as $$
 select r.* from public.class_recordings r
 where r.published
  and exists(select 1 from public.student_records sr join public.profiles p on p.id=sr.user_id
             where sr.user_id=p_user and sr.status<>'withdrawn' and p.account_status='active')
  and (r.all_students or exists(select 1 from public.submissions s where s.student_user_id=p_user and s.cohort=r.cohort));
$$;
revoke all on function amas_private.recordings_for(uuid) from public,anon,authenticated;

create function public.my_recordings() returns jsonb
 language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'course',r.course,'lesson',r.lesson_no,'part',r.lesson_part,
  'title',r.title,'day',r.held_on,'path',r.path,'seconds',r.seconds) order by r.held_on,r.lesson_no,r.lesson_part,r.created_at),'[]'::jsonb)
 from amas_private.recordings_for(auth.uid()) r;
$$;
create function public.can_hear_recording(p_path text) returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select 1 from amas_private.recordings_for(auth.uid()) r where r.path=p_path);
$$;
revoke all on function public.my_recordings(), public.can_hear_recording(text) from public,anon;
grant execute on function public.my_recordings(), public.can_hear_recording(text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('class-recordings','class-recordings',false,52428800,array['audio/*']);
create policy class_recordings_read on storage.objects for select to authenticated
 using (bucket_id='class-recordings' and (public.can_hear_recording(name) or (public.is_admin_any(auth.uid()) and public.request_is_aal2())));
create policy class_recordings_upload on storage.objects for insert to authenticated
 with check (bucket_id='class-recordings' and public.is_admin_any(auth.uid()) and public.request_is_aal2());
create policy class_recordings_delete on storage.objects for delete to authenticated
 using (bucket_id='class-recordings' and public.is_admin_any(auth.uid()) and public.request_is_aal2());
