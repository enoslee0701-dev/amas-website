// 考勤负责人页（逐课考勤 + 补课，2026-11-30 起）：真实页面与权限守卫，假后端，不连线上。
import {startHarness,sleep} from './lib/sis-harness.mjs';
const h=await startHarness({profilePrefix:'amas-attendance-',shotPrefix:'attendance'});
const DAY=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const S1='00000000-0000-4000-8000-000000000001',S2='00000000-0000-4000-8000-000000000002',S3='00000000-0000-4000-8000-000000000003',SN='00000000-0000-4000-8000-000000000009';
const base=()=>({cohort:'10月班',admin:false,
 courses:[{title:'新信徒教材',status:'done',sort:1,lessons:8},{title:'确信生活',status:'current',sort:2,lessons:null}],
 roster:[{id:11,name:'测试学员甲',alias:'甲称呼',joined_on:null,current:true},{id:12,name:'测试学员乙',alias:'',joined_on:null,current:true},{id:13,name:'测试学员丙',alias:'',joined_on:'2026-11-23',current:true}],
 sessions:[{id:S1,day:'2026-10-21',title:'新信徒教材 第2课',course:'新信徒教材',lesson:2,part:'',report:'recorded',source:'import',note:'',version:3,roster:[11,12,13]},
  {id:S2,day:'2026-11-02',title:'确信生活 第1课 · 第1部分',course:'确信生活',lesson:1,part:'第1部分',report:'no_report',source:'import',note:'当日没有考勤报告',version:1,roster:[11,12,13]},
  {id:S3,day:'2026-11-26',title:'确信生活 第7课 · 完整授课',course:'确信生活',lesson:7,part:'完整授课',report:'recorded',source:'import',note:'',version:2,roster:[11,12,13]}],
 marks:[{s:S1,id:11,status:'excused',note:'',makeup:'pending',makeup_on:null,makeup_note:''},{s:S3,id:12,status:'excused',note:'',makeup:'done',makeup_on:'2026-11-28',makeup_note:''}],
 pending:[{name:'测试昵称',joined_on:null,rows:[{s:S1,status:'excused',makeup:'pending'}]}]});
const withToday=()=>{const b=base();b.sessions.push({id:SN,day:DAY,title:'确信生活 第8课',course:'确信生活',lesson:8,part:'',report:'recorded',source:'whatsapp',note:'',version:5,roster:[11,12,13]});b.marks.push({s:SN,id:11,status:'excused',note:'已提前请假',makeup:'pending',makeup_on:null,makeup_note:''},{s:SN,id:12,status:'present',note:'',makeup:'',makeup_on:null,makeup_note:''},{s:SN,id:13,status:'present',note:'',makeup:'',makeup_on:null,makeup_note:''});return b;};
const scen=(role='attendance_clerk',book=base())=>({session:{user:{id:'attendance-fixture',email:'attendance@example.invalid'}},aal:'aal2',rpc:{my_roles:{data:[{role}]},mfa_required:{data:true},my_profile:{data:{display_name:'测试负责人'}},attendance_book:{data:book},attendance_lesson_save:{data:{ok:true,session:SN,version:6}},attendance_makeup_set:{data:{ok:true}},attendance_link_name:{data:{ok:true,moved:1}},attendance_alias_set:{data:{ok:true}},attendance_course_save:{data:{ok:true}}}});
const choose=async(id,status)=>{await h.click('[data-id="'+id+'"]');await h.click('#memberEditor [data-status="'+status+'"]');await sleep(30);};
const marked=(id,status)=>h.ev(`document.querySelector('.att-person[data-id="${id}"]').dataset.currentStatus===${JSON.stringify(status)}`);
const key=async(k,code,vk,mod=0)=>{await h.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:k,code,windowsVirtualKeyCode:vk,modifiers:mod});await h.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk,modifiers:mod});};
const okDialog=async()=>{await sleep(40);await h.click('.portal-modal [data-ok]');await sleep(120);};
try{
 await h.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await h.open('portal/',scen());await sleep(250);
 h.ok('A1 single role lands directly on attendance',await h.ev(`location.pathname.endsWith('/portal/attendance/')&&!!document.querySelector('#roster')`));
 h.ok('A2 only own class recordings are linked from the attendance page',await h.ev(`[...document.querySelectorAll('a')].every(a=>a.getAttribute('href').startsWith('?day=')||a.getAttribute('href')==='../student/recordings/')&&!document.querySelector('.portal-shell')`));
 h.ok('A3 no academic or financial features',!(await h.txt()).match(/学籍管理|费用管理|作业|成绩|报名收件箱|切换空间/));
 h.ok('A4 header shows finished and current textbook',(await h.txt()).includes('已完成 《新信徒教材》')&&(await h.txt()).includes('正在进行《确信生活》，上到 第7课 · 完整授课'));
 h.ok('A5 new day: current textbook preselected, next lesson suggested, all unmarked',await h.ev(`document.querySelector('#course').value==='确信生活'&&document.querySelector('#lesson').value==='8'&&document.querySelector('#part').value===''&&document.querySelector('#summary').textContent.includes('未登记 3')&&document.querySelector('#save').disabled`));
 h.ok('A6 roll call shows attendance name with real name underneath',await h.ev(`document.querySelector('.att-person[data-id="11"]').textContent.includes('甲称呼')&&document.querySelector('.att-person[data-id="11"]').textContent.includes('测试学员甲')`));
 h.ok('A7 unmatched history names are flagged, not on roll call',(await h.txt()).includes('还有 1 个历史表格里的称呼')&&await h.ev(`document.querySelectorAll('.att-person').length===3`));
 await h.click('[data-id="11"]');await h.setVal('#memberNote','已提前请假');await h.click('#memberEditor [data-status="excused"]');await sleep(30);
 await h.click('#allPresent');
 h.ok('A8 bulk present preserves leave exceptions',await marked(11,'excused')&&await marked(12,'present')&&await marked(13,'present'));
 await h.setVal('#search','乙');
 h.ok('A9 name search filters locally (real name or attendance name)',await h.ev(`document.querySelector('.att-person[data-id="11"]').hidden&&!document.querySelector('.att-person[data-id="12"]').hidden`));
 await h.setVal('#search','');
 await h.ev(`window.__SCEN.rpc.attendance_book={data:${JSON.stringify(withToday())}};window.__SCEN.rpc.attendance_lesson_save.delay=300;true`);
 await h.click('#save');await h.click('#save');await sleep(500);
 const calls=await h.rpcCalls('attendance_lesson_save');
 h.ok('A10 double click makes one save',calls.length===1);
 const a=calls[0]?.args||{};
 h.ok('A11 save carries textbook, lesson, part; no client cohort/homework/actor',a.p_day===DAY&&a.p_course==='确信生活'&&a.p_lesson===8&&a.p_part===''&&a.p_session===null&&a.p_version===0&&a.p_cohort===null&&a.p_entries.length===3&&a.p_entries.every(e=>!('homework' in e)&&!('actor' in e))&&a.p_entries.find(e=>e.id===11).note==='已提前请假',JSON.stringify(a));
 h.ok('A12 after save the persisted day is shown',(await h.txt()).includes('考勤已保存')&&await h.ev(`document.querySelector('#save').disabled&&document.querySelector('.att-person[data-id="11"]').dataset.currentStatus==='excused'`)&&(await h.txt()).includes('这一天已有记录'));
 await choose(12,'late');await h.ev(`window.__SCEN.rpc.attendance_lesson_save={data:{ok:false,error:'conflict'}};true`);await h.click('#save');await sleep(120);
 h.ok('A13 version conflict preserves draft and asks for reload',(await h.txt()).includes('其他人刚修改过')&&await h.ev(`document.querySelector('#save').disabled`)&&await marked(12,'late'));
 const edit=(await h.rpcCalls('attendance_lesson_save')).slice(-1)[0]?.args||{};
 h.ok('A14 editing an existing day sends only changed people with its version',edit.p_session===SN&&edit.p_version===5&&edit.p_entries.length===1&&edit.p_entries[0].id===12&&edit.p_entries[0].status==='late',JSON.stringify(edit));
 await h.click('#reload');await sleep(60);await okDialog();
 await choose(12,'late');await h.ev(`window.__SCEN.rpc.attendance_lesson_save={data:null,error:{message:'network'}};true`);await h.click('#save');await sleep(120);
 h.ok('A15 lost response blocks duplicate submission',(await h.txt()).includes('没有收到可靠')&&await h.ev(`document.querySelector('#save').disabled&&[...document.querySelectorAll('.att-person')].every(b=>b.disabled)`));
 await h.click('#reload');await sleep(60);await okDialog();
 // 历史日期：打开导入的课
 await h.setVal('#day','2026-11-26');await sleep(120);
 h.ok('A16 opening an imported day loads its textbook/lesson and leave',await h.ev(`document.querySelector('#lesson').value==='7'&&document.querySelector('#part').value==='完整授课'&&document.querySelector('.att-person[data-id="12"]').dataset.currentStatus==='excused'`)&&(await h.txt()).includes('来自历史表格'));
 h.ok('A17 member who joined later is hidden before join date',await h.ev(`(()=>{document.querySelector('#day').value='2026-10-21';document.querySelector('#day').dispatchEvent(new Event('change'));return new Promise(r=>setTimeout(()=>r(document.querySelectorAll('.att-person').length===2&&!document.querySelector('.att-person[data-id="13"]')),80));})()`));
 // 补课
 await h.click('[data-tab="makeup"]');await sleep(40);
 h.ok('A18 makeup tab lists pending items with count badge',(await h.ev(`document.querySelector('#mkCount').textContent.trim()`))==='3'&&await h.ev(`document.querySelectorAll('#makeupList [data-mk="done"]').length===2`)&&(await h.txt()).includes('先对应学员才能登记'));
 await h.setVal('#makeupDate','2026-10-01');await h.click('#makeupList [data-mk="done"]');await sleep(80);
 h.ok('A19 makeup date before the missed lesson is refused locally',(await h.rpcCalls('attendance_makeup_set')).length===0&&(await h.txt()).includes('不能早于缺课当天'));
 await h.setVal('#makeupDate','2026-11-29');await h.click('#makeupList [data-mk="done"]');await sleep(150);
 const mk=(await h.rpcCalls('attendance_makeup_set'))[0]?.args||{};
 h.ok('A20 makeup done uses chosen date',mk.p_session===S1&&mk.p_submission===11&&mk.p_status==='done'&&mk.p_on==='2026-11-29',JSON.stringify(mk));
 await h.click('[data-mkfilter="done"]');await sleep(40);
 h.ok('A21 done filter shows completed makeup with undo',(await h.txt()).includes('已补课（2026-11-28）')&&await h.ev(`!!document.querySelector('#makeupList [data-mk="pending"]')`));
 // 名单与教材
 await h.click('[data-tab="names"]');await sleep(40);
 await h.ev(`document.querySelector('[data-link-select]').value='12';true`);await h.click('[data-link="测试昵称"]');await okDialog();
 const ln=(await h.rpcCalls('attendance_link_name'))[0]?.args||{};
 h.ok('A22 linking a history name requires confirmation and sends chosen student',ln.p_name==='测试昵称'&&ln.p_submission===12,JSON.stringify(ln));
 await h.setVal('[data-alias="12"]','乙称呼');await h.click('[data-alias-save="12"]');await sleep(120);
 h.ok('A23 attendance name can be edited',(await h.rpcCalls('attendance_alias_set'))[0]?.args.p_alias==='乙称呼');
 await h.setVal('#newCourseTitle','门徒训练');await h.click('#newCourseAdd');await sleep(120);
 h.ok('A24 new textbook can be added',(await h.rpcCalls('attendance_course_save'))[0]?.args.p_title==='门徒训练');
 await h.click('[data-tab="log"]');await sleep(40);
 h.ok('A25 record list shows no-report day and leave names',(await h.txt()).includes('无当日考勤报告')&&(await h.txt()).includes('甲称呼'));
 await h.click('#logList a[href*="2026-11-26"]');await sleep(120);
 h.ok('A26 修改 opens that day in roll call',await h.ev(`!document.querySelector('#pane-mark').hidden&&document.querySelector('#day').value==='2026-11-26'`));
 // 新教材：从下拉选择
 await h.setVal('#day',DAY);await sleep(80);
 await h.ev(`document.querySelector('#course').value='__new';document.querySelector('#course').dispatchEvent(new Event('change'));true`);await sleep(30);
 h.ok('A27 switching an existing day to a new textbook shows a name field, keeps lesson, marks unsaved',await h.ev(`!document.querySelector('#newCourseWrap').hidden&&document.querySelector('#lesson').value==='8'&&!document.querySelector('#save').disabled`));
 // 键盘：编辑框里 Tab 循环、Esc 回到姓名
 await h.click('[data-tab="mark"]');await h.click('.att-person[data-id="12"]');await sleep(30);
 await h.ev(`document.querySelector('#memberOptions button').focus();true`);await key('Tab','Tab',9,8);const back=await h.ev(`document.activeElement.id==='closeMember'`);await key('Tab','Tab',9);
 h.ok('A28 member editor traps Tab both ways',back&&await h.ev(`document.activeElement===document.querySelector('#memberOptions button')`));
 await key('Escape','Escape',27);await sleep(40);
 h.ok('A29 Escape closes editor and restores focus to the name',await h.ev(`!document.querySelector('#memberEditor').hasAttribute('open')&&document.activeElement.dataset.id==='12'`));
 for(const width of [320,390]){await h.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
  for(const t of ['mark','makeup','log','names']){await h.click('[data-tab="'+t+'"]');await sleep(30);
   h.ok('A30 '+width+'px '+t+' has no horizontal page scroll',await h.ev(`document.documentElement.scrollWidth<=innerWidth`));}}
 await h.click('[data-tab="mark"]');await h.shot('mobile');
 h.ok('A31 tap targets >=44px',await h.ev(`[...document.querySelectorAll('.att-person,[data-tab],#save,#allPresent')].every(b=>b.getBoundingClientRect().height>=44)`));
 // 读取异常、错班级
 await h.ev(`window.onbeforeunload=null;true`);
 const broken=scen();broken.rpc.attendance_book={data:{cohort:'10月班'}};await h.open('portal/attendance/',broken);
 h.ok('A32 malformed book is a visible read failure, not an empty class',(await h.txt()).includes('读取失败')&&await h.ev(`document.querySelector('#save').disabled&&!document.querySelector('.att-person')`));
 // 权限
 for(const role of ['student','teacher','finance']){await h.open('portal/attendance/',scen(role));await sleep(250);h.ok('A33 '+role+' cannot open clerk screen',!(await h.rpcCalls('attendance_book')).length&&await h.ev(`!document.querySelector('.attendance')`));}
 await h.open('portal/admin/finance/',scen());await sleep(250);
 h.ok('A34 clerk entering finance is returned to attendance',await h.ev(`location.pathname.endsWith('/portal/attendance/')`));
 const adm=scen('super_admin');adm.rpc.attendance_book={data:{...base(),admin:true}};await h.open('portal/attendance/?cohort=10%E6%9C%88%E7%8F%AD',adm);
 h.ok('A35 admin can open roll call for a chosen cohort, with way back',(await h.rpcCalls('attendance_book'))[0]?.args.p_cohort==='10月班'&&(await h.txt()).includes('返回管理后台'));
 const studentClerk=scen();studentClerk.rpc.my_roles={data:[{role:'student'},{role:'attendance_clerk'}]};studentClerk.rpc.my_profile={data:{display_name:'孙莹'}};
 await h.open('portal/',studentClerk);await sleep(250);
 h.ok('A36 student + clerk goes directly to attendance with own name',await h.ev(`location.pathname.endsWith('/portal/attendance/')`)&&(await h.txt()).includes('孙莹 · 考勤负责人'));
 const admin=scen('super_admin');admin.rpc.admin_list_staff={data:[]};admin.rpc.admin_attendance_operators={data:[]};admin.rpc.admin_find_user={data:[{user_id:'00000000-0000-4000-8000-000000000021',display_name:'考勤测试同学',email:'clerk@example.invalid',roles:['applicant']}]};admin.rpc.admin_set_attendance_operator={data:{ok:true}};
 await h.open('portal/admin/roles/',admin);
 await h.setVal('#attEmail','clerk@example.invalid');await h.click('#attLookup button');await sleep(100);await h.click('#attHit button');await sleep(80);
 h.ok('A37 superadmin gets explicit limited-account confirmation',(await h.txt()).includes('保留原学籍与登录账号'));
 await h.click('.portal-modal [data-ok]');await sleep(120);
 h.ok('A38 confirmed assignment uses protected RPC',(await h.rpcCalls('admin_set_attendance_operator'))[0]?.args.p_enabled===true);
 h.ok('A39 zero external requests',h.external()===0);
}catch(e){h.fail(e.stack||String(e));}
process.exitCode=await h.close('ATTENDANCE OPERATOR');
