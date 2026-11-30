// 管理后台「考勤与补课」：学员汇总、逐课矩阵、逐日、补课、名单与教材、修改记录。假后端。
import {startHarness,sleep} from './lib/sis-harness.mjs';
const h=await startHarness({profilePrefix:'amas-review-',shotPrefix:'attendance-review'});
const S1='00000000-0000-4000-8000-000000000001',S2='00000000-0000-4000-8000-000000000002',S3='00000000-0000-4000-8000-000000000003';
const book={cohort:'10月班',admin:true,
 courses:[{title:'新信徒教材',status:'done',sort:1,lessons:8},{title:'确信生活',status:'current',sort:2,lessons:null}],
 roster:[{id:11,name:'测试学员甲',alias:'=公式称呼',joined_on:null,current:true},{id:12,name:'测试学员乙',alias:'',joined_on:null,current:true},{id:13,name:'测试学员丙',alias:'',joined_on:'2026-11-23',current:true}],
 sessions:[{id:S1,day:'2026-10-21',title:'新信徒教材 第2课',course:'新信徒教材',lesson:2,part:'',report:'recorded',source:'import',note:'',version:3,roster:[11,12,13]},
  {id:S2,day:'2026-11-02',title:'确信生活 第1课 · 第1部分',course:'确信生活',lesson:1,part:'第1部分',report:'no_report',source:'import',note:'当日没有考勤报告',version:1,roster:[11,12,13]},
  {id:S3,day:'2026-11-26',title:'确信生活 第7课 · 完整授课',course:'确信生活',lesson:7,part:'完整授课',report:'recorded',source:'import',note:'',version:2,roster:[11,12,13]}],
 marks:[{s:S1,id:11,status:'excused',note:'',makeup:'pending',makeup_on:null,makeup_note:''},{s:S3,id:12,status:'excused',note:'',makeup:'done',makeup_on:'2026-11-28',makeup_note:''},{s:S3,id:11,status:'late',note:'',makeup:'',makeup_on:null,makeup_note:''}],
 pending:[{name:'测试昵称',joined_on:null,rows:[{s:S1,status:'excused',makeup:'pending'},{s:S3,status:'excused',makeup:'pending'}]}]};
const hist={rows:[{id:2,held_on:'2026-11-26',title:'确信生活 第7课',name:'测试学员乙',actor_name:'测试负责人',created_at:'2026-11-28T03:00:00Z',operation:'makeup',old_status:'pending',new_status:'done',old_note:'',new_note:'2026-11-28'},{id:1,held_on:'2026-11-26',title:'确信生活 第7课',name:'测试学员乙',actor_name:'测试负责人',created_at:'2026-11-27T03:00:00Z',operation:'update',old_status:'absent',new_status:'excused',old_note:'',new_note:'已提前请假'}],next_before:null,legacy_saves:0};
const scen=role=>({session:{user:{id:'review-fixture'}},aal:'aal2',tables:{submission_cohorts:{data:[{name:'10月班'},{name:'11月班'}]}},rpc:{my_roles:{data:[{role}]},mfa_required:{data:false},my_profile:{data:{display_name:'测试教务'}},attendance_book:{data:book},admin_attendance_history:{data:hist},attendance_makeup_set:{data:{ok:true}},attendance_link_name:{data:{ok:true,moved:2}},attendance_course_save:{data:{ok:true}}}});
const txt=()=>h.txt();
try{
 await h.open('portal/admin/attendance/',scen('super_admin'));
 h.ok('R1 reads the attendance book for 10月班',(await h.rpcCalls('attendance_book'))[0]?.args.p_cohort==='10月班');
 h.ok('R2 cards: lessons, current textbook, missed, pending makeup, no-report days, names to match',await h.ev(`(()=>{const t=document.querySelector('#cards').textContent;return t.includes('3正式上课次数')&&t.includes('确信生活')&&t.includes('已完成：新信徒教材')&&t.includes('4缺课合计')&&t.includes('3待补课')&&t.includes('1天没有考勤报告')&&t.includes('1个称呼待对应学员');})()`),await h.ev(`document.querySelector('#cards').textContent`));
 h.ok('R3 summary: per-textbook missed counts, late, pending vs done',await h.ev(`(()=>{const rows=[...document.querySelectorAll('#reviewContent tbody tr')].map(r=>[...r.cells].map(c=>c.textContent));const f=n=>rows.find(r=>r[0].startsWith(n));return f('测试昵称')?.slice(1).join('|')==='1|1|2|0|2|0'&&f('=公式称呼')?.slice(1).join('|')==='1|0|1|1|1|0'&&f('测试学员乙')?.slice(1).join('|')==='0|1|1|0|0|1'&&document.querySelector('#reviewContent tfoot').textContent.includes('合计');})()`));
 await h.ev(`window.__csv=null;URL.createObjectURL=b=>{window.__csv=b;return 'blob:test-only'};HTMLAnchorElement.prototype.click=function(){};true`);await h.click('#export');
 h.ok('R4 summary CSV is formula-safe with BOM',await h.ev(`(async()=>{const u=new Uint8Array(await window.__csv.arrayBuffer());const s=await window.__csv.text();return u[0]===0xEF&&u[1]===0xBB&&u[2]===0xBF&&s.includes("'=公式称呼")&&s.includes('缺课合计');})()`));
 await h.click('[data-view="matrix"]');await sleep(40);
 h.ok('R5 matrix defaults to current textbook: no-report, done makeup, late',await h.ev(`document.querySelector('#matrixCourse').value==='确信生活'&&!!document.querySelector('.c-noreport')&&document.querySelector('#reviewContent').textContent.includes('已补')&&!!document.querySelector('.c-late')`));
 await h.setVal('#matrixCourse','新信徒教材');await sleep(40);
 h.ok('R6 matrix: member who joined later shows 未加入, unknown shows —',await h.ev(`(()=>{const r=[...document.querySelectorAll('#reviewContent tbody tr')];const c=r.find(x=>x.cells[0].textContent.startsWith('测试学员丙'));const b=r.find(x=>x.cells[0].textContent.startsWith('测试学员乙'));return c.cells[2].textContent==='未加入'&&b.cells[2].textContent==='—';})()`));
 await h.click('#export');h.ok('R7 matrix CSV exports chosen textbook',await h.ev(`(async()=>{const s=await window.__csv.text();return s.includes('2026-10-21 第2课')&&s.includes('未加入');})()`));
 await h.click('[data-view="daily"]');await sleep(40);
 h.ok('R8 daily list: no-report tag, leave names, edit link to roll call',(await txt()).includes('无当日考勤报告')&&(await txt()).includes('测试学员乙')&&await h.ev(`[...document.querySelectorAll('#reviewContent a')].some(a=>a.getAttribute('href')==='../../attendance/?day=2026-11-26&cohort=10%E6%9C%88%E7%8F%AD')`));
 await h.click('[data-view="makeup"]');await sleep(40);
 h.ok('R9 makeup list with date picker; unmatched names cannot be marked',await h.ev(`!document.querySelector('#mkDateWrap').hidden`)&&(await txt()).includes('先对应学员才能登记'));
 await h.setVal('#makeupDate','2026-11-29');await h.click('#reviewContent [data-mk="waived"]');await sleep(150);
 const mk=(await h.rpcCalls('attendance_makeup_set'))[0]?.args||{};
 h.ok('R10 waive makeup sends protected RPC',mk.p_status==='waived'&&mk.p_submission===11&&mk.p_session===S1,JSON.stringify(mk));
 await h.click('[data-view="names"]');await sleep(40);
 await h.ev(`document.querySelector('[data-link-select]').value='13';true`);await h.click('[data-link="测试昵称"]');await sleep(60);
 h.ok('R11 link confirmation states how many records move',(await txt()).includes('2 条请假记录转给「测试学员丙」'));
 await h.click('.portal-modal [data-ok]');await sleep(150);
 h.ok('R12 confirmed link calls RPC and reloads',(await h.rpcCalls('attendance_link_name'))[0]?.args.p_submission===13&&(await h.rpcCalls('attendance_book')).length>=3);
 await h.ev(`document.querySelector('[data-course-status="1"]').value='done';true`);await h.click('[data-course-save="1"]');await sleep(120);
 h.ok('R13 textbook status can be changed',(await h.rpcCalls('attendance_course_save'))[0]?.args.p_status==='done'&&(await h.rpcCalls('attendance_course_save'))[0]?.args.p_old_title==='确信生活');
 await h.click('[data-view="history"]');await sleep(150);
 h.ok('R14 history shows makeup change and status change with actor',(await txt()).includes('补课：待补课 → 已补课')&&(await txt()).includes('缺席 → 请假')&&(await txt()).includes('测试负责人'));
 await h.click('[data-view="summary"]');
 for(const width of [320,390,1280]){await h.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<600});
  for(const v of ['summary','matrix','makeup','names']){await h.click('[data-view="'+v+'"]');await sleep(30);h.ok('R15 '+width+'px '+v+' no page-level horizontal scroll',await h.ev(`document.documentElement.scrollWidth<=innerWidth`));}}
 await h.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await h.click('[data-view="summary"]');await h.shot('mobile');
 const broken=scen('registrar');broken.rpc.attendance_book={data:null,error:{message:'network'}};await h.open('portal/admin/attendance/',broken);
 h.ok('R16 read failure is not shown as empty data',(await txt()).includes('读取失败')&&await h.ev(`!document.querySelector('#reviewContent table')`));
 for(const role of ['student','finance','attendance_clerk']){await h.open('portal/admin/attendance/',scen(role));await sleep(100);h.ok('R17 denied '+role,await h.ev(`!document.querySelector('#reviewContent')&&!location.pathname.endsWith('/admin/attendance/')`)&&(role==='attendance_clerk'?await h.ev(`location.pathname.endsWith('/portal/attendance/')`):!(await h.rpcCalls('attendance_book')).length));}
 h.ok('R18 no external requests',h.external()===0);
}catch(e){h.fail(e.stack||String(e));}
process.exitCode=await h.close('ATTENDANCE REVIEW');
