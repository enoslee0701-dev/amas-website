-- 逐课考勤与补课（Enos 2026-11-30）：每次上课记「教材 · 第几课 · 第几部分」，
-- 请假 / 缺席自动生成补课项（待补课 → 已补课 / 免补），教材有「已完成 / 进行中」状态；
-- 历史表格里的称呼（昵称）先放待对应区，由考勤负责人或教务在后台对应到在册学员后才计入。
-- 考勤负责人仍只限本班（attendance_scope），管理员需两步验证；学员数据不写进本文件。

alter table public.cohort_sessions drop constraint cohort_sessions_source_check;
alter table public.cohort_sessions add constraint cohort_sessions_source_check
 check (source = any (array['','zoom','whatsapp','onsite','other','import']));
alter table public.cohort_sessions
 add column course text not null default '' check (length(course) <= 60),
 add column lesson_no integer check (lesson_no between 1 and 200),
 add column lesson_part text not null default '' check (length(lesson_part) <= 30),
 add column report_status text not null default 'recorded' check (report_status in ('recorded','no_report'));
alter table public.cohort_marks
 add column makeup_status text not null default '' check (makeup_status in ('','pending','done','waived')),
 add column makeup_on date,
 add column makeup_note text not null default '' check (length(makeup_note) <= 200);

create table public.cohort_courses (
 cohort text not null references public.submission_cohorts(name) on update cascade on delete cascade,
 title text not null check (length(title) between 1 and 60),
 status text not null default 'planned' check (status in ('done','current','planned')),
 sort integer not null default 0,
 lessons integer check (lessons between 1 and 200),
 updated_at timestamptz not null default now(),
 primary key (cohort, title)
);
alter table public.cohort_courses enable row level security;
create policy cohort_courses_admin on public.cohort_courses for all to authenticated
 using (public.is_admin_any(auth.uid())) with check (public.is_admin_any(auth.uid()));

create table amas_private.attendance_aliases (
 submission_id bigint primary key references public.submissions(id) on delete cascade,
 alias text not null default '' check (length(alias) <= 40),
 joined_on date,
 updated_at timestamptz not null default now()
);
alter table amas_private.attendance_aliases enable row level security;
revoke all on amas_private.attendance_aliases from public,anon,authenticated;

create table amas_private.attendance_import_names (
 cohort text not null references public.submission_cohorts(name) on update cascade on delete cascade,
 raw_name text not null check (length(raw_name) between 1 and 40),
 joined_on date,
 created_at timestamptz not null default now(),
 primary key (cohort, raw_name)
);
create table amas_private.attendance_import_marks (
 cohort text not null, raw_name text not null,
 session_id uuid not null references public.cohort_sessions(id) on delete cascade,
 status text not null check (status in ('present','late','excused','absent')),
 makeup_status text not null default '' check (makeup_status in ('','pending','done','waived')),
 primary key (cohort, raw_name, session_id),
 foreign key (cohort, raw_name) references amas_private.attendance_import_names(cohort, raw_name) on update cascade on delete cascade
);
alter table amas_private.attendance_import_names enable row level security;
alter table amas_private.attendance_import_marks enable row level security;
revoke all on amas_private.attendance_import_names, amas_private.attendance_import_marks from public,anon,authenticated;

-- 请假 / 缺席 → 自动待补课；改回出席 / 迟到 / 未登记 → 补课项随之撤销。所有写入路径都经过这里。
create function amas_private.attendance_makeup_default() returns trigger
 language plpgsql set search_path='' as $$
begin
 if new.attendance in ('excused','absent') then
  if new.makeup_status = '' then new.makeup_status := 'pending'; end if;
  if new.makeup_status = 'pending' then new.makeup_on := null; end if;
 else
  new.makeup_status := ''; new.makeup_on := null; new.makeup_note := '';
 end if;
 return new;
end $$;
revoke all on function amas_private.attendance_makeup_default() from public,anon,authenticated;
create trigger attendance_makeup_default before insert or update on public.cohort_marks
 for each row execute function amas_private.attendance_makeup_default();

-- 修改记录同时记补课状态的变化（operation = 'makeup'，old/new_status 为补课状态）。
create or replace function amas_private.attendance_capture_mark() returns trigger
 language plpgsql security definer set search_path='' as $$
declare cs public.cohort_sessions; student_name text; sid uuid:=coalesce(new.session_id,old.session_id); pid bigint:=coalesce(new.submission_id,old.submission_id);
begin
 select * into cs from public.cohort_sessions where id=sid;
 if not found then return coalesce(new,old);end if;
 select name into student_name from amas_private.attendance_rosters where session_id=sid and submission_id=pid;
 if student_name is null then
  select coalesce(name,'') into student_name from public.submissions where id=pid;
  insert into amas_private.attendance_rosters(session_id,submission_id,name) values(sid,pid,coalesce(student_name,'已移除学员')) on conflict do nothing;
 end if;
 if tg_op='UPDATE' and (old.attendance,old.attendance_note) is not distinct from (new.attendance,new.attendance_note) then
  if (old.makeup_status,old.makeup_on,old.makeup_note) is distinct from (new.makeup_status,new.makeup_on,new.makeup_note) then
   insert into amas_private.attendance_changes(actor_id,actor_name,cohort,held_on,session_id,title,submission_id,name,operation,old_status,new_status,old_note,new_note)
   values(auth.uid(),coalesce((select display_name from public.profiles where id=auth.uid()),'系统维护'),cs.cohort,cs.held_on,sid,cs.title,pid,coalesce(student_name,'已移除学员'),'makeup',old.makeup_status,new.makeup_status,
    coalesce(old.makeup_on::text,'')||case when old.makeup_note<>'' then ' '||old.makeup_note else '' end,
    coalesce(new.makeup_on::text,'')||case when new.makeup_note<>'' then ' '||new.makeup_note else '' end);
  end if;
  return new;
 end if;
 insert into amas_private.attendance_changes(actor_id,actor_name,cohort,held_on,session_id,title,submission_id,name,operation,old_status,new_status,old_note,new_note)
 values(auth.uid(),coalesce((select display_name from public.profiles where id=auth.uid()),'系统维护'),cs.cohort,cs.held_on,sid,cs.title,pid,coalesce(student_name,'已移除学员'),lower(tg_op),old.attendance,new.attendance,old.attendance_note,new.attendance_note);
 return coalesce(new,old);
end $$;
revoke all on function amas_private.attendance_capture_mark() from public,anon,authenticated;

-- 谁能读写哪个班：管理员（两步验证）任一班；考勤负责人只限本班，传别的班直接拒绝。
create function amas_private.attendance_book_scope(p_cohort text) returns text
 language plpgsql stable security definer set search_path='' as $$
declare c text;
begin
 if auth.uid() is null then raise exception using errcode='42501',message='attendance_forbidden';end if;
 if public.is_admin_any(auth.uid()) then
  if not public.request_is_aal2() then raise exception using errcode='42501',message='mfa_required';end if;
  c:=coalesce(nullif(btrim(p_cohort),''),'10月班');
  if not exists(select 1 from public.submission_cohorts where name=c) then raise exception 'invalid_cohort';end if;
  return c;
 end if;
 c:=amas_private.attendance_scope();
 if nullif(btrim(p_cohort),'') is not null and btrim(p_cohort)<>c then raise exception using errcode='42501',message='outside_cohort';end if;
 return c;
end $$;
revoke all on function amas_private.attendance_book_scope(text) from public,anon,authenticated;

create function amas_private.lesson_title(p_course text,p_lesson integer,p_part text) returns text
 language sql immutable set search_path='' as $$
 select left(p_course||' 第'||p_lesson||'课'||case when coalesce(p_part,'')='' then '' else ' · '||p_part end,120);
$$;
revoke all on function amas_private.lesson_title(text,integer,text) from public,anon,authenticated;

-- 把历史表格里的一个称呼对应到在册学员：请假记录与补课状态转入正式考勤，称呼记为该学员的考勤称呼。
create function amas_private.attendance_import_apply(p_cohort text,p_name text,p_submission bigint) returns integer
 language plpgsql security definer set search_path='' as $$
declare j date; k integer;
begin
 select joined_on into j from amas_private.attendance_import_names where cohort=p_cohort and raw_name=p_name for update;
 if not found then return -1;end if;
 if not exists(select 1 from public.submissions where id=p_submission and cohort=p_cohort and type='application') then raise exception 'outside_roster';end if;
 insert into public.cohort_marks(session_id,submission_id,attendance,attendance_note,makeup_status)
  select m.session_id,p_submission,m.status,'',m.makeup_status from amas_private.attendance_import_marks m
  where m.cohort=p_cohort and m.raw_name=p_name
  on conflict(session_id,submission_id) do nothing;
 get diagnostics k=row_count;
 insert into amas_private.attendance_aliases(submission_id,alias,joined_on) values(p_submission,p_name,j)
  on conflict(submission_id) do update set
   alias=case when amas_private.attendance_aliases.alias='' then excluded.alias else amas_private.attendance_aliases.alias end,
   joined_on=coalesce(amas_private.attendance_aliases.joined_on,excluded.joined_on),updated_at=now();
 delete from amas_private.attendance_import_names where cohort=p_cohort and raw_name=p_name;
 return k;
end $$;
revoke all on function amas_private.attendance_import_apply(text,text,bigint) from public,anon,authenticated;

-- 一次读出整本考勤簿：教材、名单（含考勤称呼）、每次上课、每条考勤与补课、待对应的历史称呼。
create function public.attendance_book(p_cohort text default null) returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare c text; result jsonb;
begin
 c:=amas_private.attendance_book_scope(p_cohort);
 with ses as (select * from public.cohort_sessions where cohort=c),
 people as (
  select s.id,coalesce(s.name,'') as name,(s.cohort=c and s.type='application') as current from public.submissions s
  where (s.cohort=c and s.type='application') or exists(select 1 from public.cohort_marks m join ses on ses.id=m.session_id where m.submission_id=s.id))
 select jsonb_build_object('cohort',c,'admin',public.is_admin_any(auth.uid()),
  'courses',coalesce((select jsonb_agg(jsonb_build_object('title',k.title,'status',k.status,'sort',k.sort,'lessons',k.lessons) order by k.sort,k.title) from public.cohort_courses k where k.cohort=c),'[]'::jsonb),
  'roster',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'alias',coalesce(a.alias,''),'joined_on',a.joined_on,'current',p.current) order by coalesce(nullif(a.alias,''),p.name),p.id) from people p left join amas_private.attendance_aliases a on a.submission_id=p.id),'[]'::jsonb),
  'sessions',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'day',x.held_on,'title',x.title,'course',x.course,'lesson',x.lesson_no,'part',x.lesson_part,'report',x.report_status,'source',x.source,'note',x.note,'version',x.attendance_version,
     'roster',coalesce((select jsonb_agg(r.submission_id order by r.submission_id) from amas_private.attendance_rosters r where r.session_id=x.id),'[]'::jsonb)) order by x.held_on,x.created_at,x.id) from ses x),'[]'::jsonb),
  'marks',coalesce((select jsonb_agg(jsonb_build_object('s',m.session_id,'id',m.submission_id,'status',m.attendance,'note',m.attendance_note,'makeup',m.makeup_status,'makeup_on',m.makeup_on,'makeup_note',m.makeup_note) order by m.session_id,m.submission_id) from public.cohort_marks m join ses on ses.id=m.session_id),'[]'::jsonb),
  'pending',coalesce((select jsonb_agg(jsonb_build_object('name',n.raw_name,'joined_on',n.joined_on,
     'rows',coalesce((select jsonb_agg(jsonb_build_object('s',im.session_id,'status',im.status,'makeup',im.makeup_status) order by im.session_id) from amas_private.attendance_import_marks im where im.cohort=n.cohort and im.raw_name=n.raw_name),'[]'::jsonb)) order by n.raw_name) from amas_private.attendance_import_names n where n.cohort=c),'[]'::jsonb)
 ) into result;
 return result;
end $$;

-- 保存一次上课：教材 / 第几课 / 部分 + 全班考勤。一天一条（与旧版一致），版本号防止两人同时改。
create function public.attendance_lesson_save(p_cohort text,p_day date,p_session uuid,p_version bigint,p_course text,p_lesson integer,p_part text,p_entries jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare c text; sid uuid; v bigint; n integer; t text; entry jsonb; old_marks jsonb; k text:=btrim(coalesce(p_course,'')); part text:=btrim(coalesce(p_part,''));
begin
 c:=amas_private.attendance_book_scope(p_cohort);
 if p_day is null or length(k) not between 1 and 60 or p_lesson is null or p_lesson not between 1 and 200 or length(part)>30
  or jsonb_typeof(p_entries) is distinct from 'array' then return jsonb_build_object('ok',false,'error','validation_failed');end if;
 n:=jsonb_array_length(p_entries);
 if n<1 or n>500 or exists(select 1 from jsonb_array_elements(p_entries) e where jsonb_typeof(e) is distinct from 'object'
  or e->>'status' is null or e->>'status' not in ('','present','late','absent','excused')
  or coalesce(length(e->>'note'),0)>500 or e->>'id' is null or (e->>'id')!~'^[0-9]{1,18}$')
  or (select count(distinct e->>'id') from jsonb_array_elements(p_entries) e)<>n then
  return jsonb_build_object('ok',false,'error','validation_failed');end if;
 perform pg_advisory_xact_lock(hashtextextended('amas.attendance.'||c||'.'||p_day::text,0));
 if p_session is not null and not exists(select 1 from public.cohort_sessions where id=p_session and cohort=c and held_on=p_day) then
  return jsonb_build_object('ok',false,'error','outside_cohort');end if;
 if exists(select 1 from jsonb_array_elements(p_entries) e where not exists(select 1 from public.submissions s where s.id=(e->>'id')::bigint
  and ((s.cohort=c and s.type='application') or (p_session is not null and exists(select 1 from amas_private.attendance_rosters r where r.session_id=p_session and r.submission_id=s.id))))) then
  return jsonb_build_object('ok',false,'error','outside_roster');end if;
 t:=amas_private.lesson_title(k,p_lesson,part);
 if not exists(select 1 from public.cohort_courses where cohort=c and title=k) then
  update public.cohort_courses set status='done',updated_at=now() where cohort=c and status='current';
  insert into public.cohort_courses(cohort,title,status,sort) values(c,k,'current',coalesce((select max(sort)+1 from public.cohort_courses where cohort=c),1));
 end if;
 if p_session is null then
  if exists(select 1 from public.cohort_sessions where cohort=c and held_on=p_day) then return jsonb_build_object('ok',false,'error','reload_required');end if;
  if p_version is distinct from 0 then return jsonb_build_object('ok',false,'error','conflict');end if;
  insert into public.cohort_sessions(cohort,held_on,title,source,created_by,course,lesson_no,lesson_part,report_status)
   values(c,p_day,t,'whatsapp',auth.uid(),k,p_lesson,part,'recorded') returning id into sid;
 else
  select id,attendance_version into sid,v from public.cohort_sessions where id=p_session and cohort=c and held_on=p_day for update;
  if sid is null then return jsonb_build_object('ok',false,'error','outside_cohort');end if;
  if v is distinct from p_version then return jsonb_build_object('ok',false,'error','conflict');end if;
  update public.cohort_sessions set course=k,lesson_no=p_lesson,lesson_part=part,report_status='recorded',
   title=case when source in ('','whatsapp','import') then t else title end
   where id=sid and (course,lesson_no,lesson_part,report_status) is distinct from (k,p_lesson,part,'recorded');
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.submission_id,'status',m.attendance,'note',m.attendance_note)),'[]'::jsonb)
 into old_marks from public.cohort_marks m where session_id=sid and submission_id in(select (e->>'id')::bigint from jsonb_array_elements(p_entries) e);
 for entry in select * from jsonb_array_elements(p_entries) loop
  insert into public.cohort_marks(session_id,submission_id,attendance,attendance_note,attendance_recorded_by)
  values(sid,(entry->>'id')::bigint,entry->>'status',coalesce(entry->>'note',''),auth.uid())
  on conflict(session_id,submission_id) do update set attendance=excluded.attendance,attendance_note=excluded.attendance_note,attendance_recorded_by=excluded.attendance_recorded_by
  where (public.cohort_marks.attendance,public.cohort_marks.attendance_note) is distinct from (excluded.attendance,excluded.attendance_note);
 end loop;
 insert into public.audit_logs(actor_id,event_type,target_type,target_id,category,old_value,new_value)
 values(auth.uid(),'attendance.saved','cohort_sessions',sid::text,'academic',old_marks,jsonb_build_object('course',k,'lesson',p_lesson,'part',part,'entries',p_entries));
 return jsonb_build_object('ok',true,'session',sid,'version',(select attendance_version from public.cohort_sessions where id=sid));
end $$;

-- 补课登记：待补课 / 已补课（须填日期）/ 免补。只对请假、缺席的记录有效。
create function public.attendance_makeup_set(p_session uuid,p_submission bigint,p_status text,p_on date,p_note text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare c text; d date; cur text; v_note text:=btrim(coalesce(p_note,''));
begin
 select cohort,held_on into c,d from public.cohort_sessions where id=p_session;
 if c is null then return jsonb_build_object('ok',false,'error','not_found');end if;
 perform amas_private.attendance_book_scope(c);
 if p_status is null or p_status not in ('pending','done','waived') or length(v_note)>200 or (p_status='done' and p_on is null)
  or (p_on is not null and (p_on<d or p_on>(now() at time zone 'Asia/Bangkok')::date+1)) then
  return jsonb_build_object('ok',false,'error','validation_failed');end if;
 select attendance into cur from public.cohort_marks where session_id=p_session and submission_id=p_submission for update;
 if cur is null or cur not in ('excused','absent') then return jsonb_build_object('ok',false,'error','not_absent');end if;
 update public.cohort_marks set makeup_status=p_status,makeup_on=case when p_status='pending' then null else p_on end,makeup_note=v_note
  where session_id=p_session and submission_id=p_submission;
 return jsonb_build_object('ok',true);
end $$;

-- 考勤称呼与加入日期（加入前的课在矩阵里显示「未加入」，不算缺课）。
create function public.attendance_alias_set(p_cohort text,p_submission bigint,p_alias text,p_joined_on date) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare c text; a text:=btrim(coalesce(p_alias,''));
begin
 c:=amas_private.attendance_book_scope(p_cohort);
 if length(a)>40 then return jsonb_build_object('ok',false,'error','validation_failed');end if;
 if not exists(select 1 from public.submissions where id=p_submission and cohort=c and type='application') then return jsonb_build_object('ok',false,'error','outside_roster');end if;
 if a='' and p_joined_on is null then delete from amas_private.attendance_aliases where submission_id=p_submission;
 else insert into amas_private.attendance_aliases(submission_id,alias,joined_on) values(p_submission,a,p_joined_on)
  on conflict(submission_id) do update set alias=excluded.alias,joined_on=excluded.joined_on,updated_at=now();
 end if;
 return jsonb_build_object('ok',true);
end $$;

create function public.attendance_link_name(p_cohort text,p_name text,p_submission bigint) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare c text; k integer;
begin
 c:=amas_private.attendance_book_scope(p_cohort);
 k:=amas_private.attendance_import_apply(c,p_name,p_submission);
 if k<0 then return jsonb_build_object('ok',false,'error','not_found');end if;
 insert into public.audit_logs(actor_id,event_type,target_type,target_id,category,old_value,new_value)
 values(auth.uid(),'attendance.name_linked','submissions',p_submission::text,'academic',null,jsonb_build_object('cohort',c,'name',p_name,'moved',k));
 return jsonb_build_object('ok',true,'moved',k);
end $$;

-- 教材：新增、改名（同步上课记录）、标记已完成 / 进行中 / 未开始。
create function public.attendance_course_save(p_cohort text,p_title text,p_status text,p_old_title text default null) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare c text; t text:=btrim(coalesce(p_title,'')); o text:=nullif(btrim(coalesce(p_old_title,'')),'');
begin
 c:=amas_private.attendance_book_scope(p_cohort);
 if length(t) not between 1 and 60 or p_status is null or p_status not in ('done','current','planned') then return jsonb_build_object('ok',false,'error','validation_failed');end if;
 if o is not null and o<>t then
  if exists(select 1 from public.cohort_courses where cohort=c and title=t) then return jsonb_build_object('ok',false,'error','exists');end if;
  update public.cohort_courses set title=t,updated_at=now() where cohort=c and title=o;
  update public.cohort_sessions set course=t,title=case when source in ('','whatsapp','import') and lesson_no is not null then amas_private.lesson_title(t,lesson_no,lesson_part) else title end where cohort=c and course=o;
 end if;
 insert into public.cohort_courses(cohort,title,status,sort) values(c,t,p_status,coalesce((select max(sort)+1 from public.cohort_courses where cohort=c),1))
  on conflict(cohort,title) do update set status=excluded.status,updated_at=now();
 return jsonb_build_object('ok',true);
end $$;

revoke all on function public.attendance_book(text),
 public.attendance_lesson_save(text,date,uuid,bigint,text,integer,text,jsonb),
 public.attendance_makeup_set(uuid,bigint,text,date,text),
 public.attendance_alias_set(text,bigint,text,date),
 public.attendance_link_name(text,text,bigint),
 public.attendance_course_save(text,text,text,text) from public,anon;
grant execute on function public.attendance_book(text),
 public.attendance_lesson_save(text,date,uuid,bigint,text,integer,text,jsonb),
 public.attendance_makeup_set(uuid,bigint,text,date,text),
 public.attendance_alias_set(text,bigint,text,date),
 public.attendance_link_name(text,text,bigint),
 public.attendance_course_save(text,text,text,text) to authenticated;
