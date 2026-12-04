// 课程录音：学员回听页与后台上传页。假后端，真播放器、真压缩。
import {startHarness,sleep} from './lib/sis-harness.mjs';
const h=await startHarness({profilePrefix:'amas-rec-',shotPrefix:'recordings'});
const id=n=>'00000000-0000-4000-8000-00000000000'+n;
const mine=[{id:id(1),course:'新信徒教材',lesson:1,part:'',title:'',day:'2026-10-19',path:'a.m4a',seconds:3700},
 {id:id(2),course:'确信生活',lesson:7,part:'完整授课',title:'<b>测试</b>',day:'2026-11-26',path:'b.m4a',seconds:60},
 {id:id(3),course:'确信生活',lesson:1,part:'第1部分',title:'',day:'2026-11-02',path:'c.m4a',seconds:60}];
const stu=(roles,rows=mine)=>({session:{user:{id:'rec-fixture'}},aal:'aal1',rpc:{my_roles:{data:roles.map(role=>({role}))},mfa_required:{data:false},my_profile:{data:{display_name:'测试学员'}},my_recordings:rows===null?{data:null,error:{message:'network'}}:{data:rows}}});
const WAV=sec=>`(()=>{const n=8000*${sec},b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.sin(i/6)*8000,true);return new Blob([b],{type:'audio/wav'});})()`;
const store=op=>h.ev(`(window.__store||[]).filter(x=>x.op==='${op}')`);
const until=async(x,ms=8000)=>{for(let t=0;t<ms;t+=100){if(await h.ev(x))return true;await sleep(100);}return false;};
try{
 await h.open('portal/student/recordings/',stu(['student']));
 h.ok('S1 latest textbook first, lessons in order',await h.ev(`[...document.querySelectorAll('.rc')].map(b=>b.dataset.id.slice(-1)).join('')==='321'`));
 h.ok('S2 text is escaped; menu entry is current',await h.ev(`!document.querySelector('.rc b b')&&document.querySelector('.nv.on').textContent.includes('课程录音')`));
 h.ok('S3 no file address until the student presses play',(await store('sign')).length===0&&await h.ev(`!document.querySelector('audio').src`));
 await h.ev(`window.__SCEN.signedUrl=URL.createObjectURL(${WAV(60)});true`);
 await h.click(`[data-id="${id(3)}"]`);
 h.ok('S4 asks private storage for a timed address',await until(`document.querySelector('#au').duration===60`)&&(await store('sign'))[0]?.path==='c.m4a');
 await h.ev(`document.querySelector('#au').pause();document.querySelector('#au').currentTime=20;true`);await sleep(200);
 await h.click('[data-skip="15"]');await sleep(200);
 h.ok('S5 skip 15 seconds',await h.ev(`Math.round(document.querySelector('#au').currentTime)===35`));
 await h.setVal('#rate','1.5');h.ok('S6 speed',await h.ev(`document.querySelector('#au').playbackRate===1.5`));
 await h.click('#next');await sleep(500);
 h.ok('S7 next lesson plays, previous position kept',(await store('sign'))[1]?.path==='b.m4a'&&await h.ev(`document.querySelector('[data-id="${id(3)}"]').textContent.includes('听到 0:35')&&document.querySelector('#au').playbackRate===1.5`));
 await h.shot('student');
 await h.open('portal/student/recordings/',stu(['student']));
 await h.ev(`window.__SCEN.signedUrl=URL.createObjectURL(${WAV(60)});true`);await h.click(`[data-id="${id(3)}"]`);
 h.ok('S8 resumes after reopening',await until(`document.querySelector('#au').currentTime>=35`));
 await h.send('Runtime.evaluate',{userGesture:true,expression:`document.querySelector('#au').currentTime=59.5;document.querySelector('#au').play()`});
 h.ok('S9 marked as finished',await until(`document.querySelector('[data-id="${id(3)}"]').textContent.includes('已听完')`));
 for(const width of [320,390,1280]){await h.send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:width<600});h.ok('S10 '+width+'px fits',await h.ev(`document.documentElement.scrollWidth<=innerWidth`));}
 await h.send('Emulation.setDeviceMetricsOverride',{width:390,height:820,deviceScaleFactor:1,mobile:true});
 await h.open('portal/student/recordings/',stu(['student']));await h.click(`[data-id="${id(1)}"]`);await sleep(200);
 h.ok('S11 refused address is explained',(await h.txt()).includes('没能打开这段录音'));
 await h.open('portal/student/recordings/',stu(['student'],[]));h.ok('S12 empty state',(await h.txt()).includes('还没有录音'));
 await h.open('portal/student/recordings/',stu(['student'],null));h.ok('S13 read failure is not shown as empty',(await h.txt()).includes('没能读到课程录音')&&!(await h.txt()).includes('还没有录音'));
 await h.open('portal/student/recordings/',stu(['attendance_clerk']));
 h.ok('S14 attendance clerk (also a student) can listen and go back',await h.ev(`document.querySelectorAll('.rc').length===3&&!!document.querySelector('#main a[href$="portal/attendance/"]')&&document.querySelectorAll('.pn .nv').length===1`));
 for(const r of ['applicant','teacher']){await h.open('portal/student/recordings/',stu([r]));h.ok('S15 '+r+' refused',!(await h.rpcCalls('my_recordings')).length&&await h.ev(`!location.pathname.endsWith('/recordings/')||!document.querySelector('.rc')`));}
 await h.open('portal/student/recordings/',{session:null});h.ok('S16 signed-out visitor goes to login',await h.ev(`location.pathname.endsWith('/login/')`));

 const rows=[{id:id(5),all_students:false,cohort:'10月班',course:'确信生活',lesson_no:6,lesson_part:'',title:'',held_on:'2026-11-24',path:'x.m4a',seconds:5400,bytes:23000000,published:true}];
 const adm=role=>({session:{user:{id:'rec-admin'}},aal:'aal2',tables:{submission_cohorts:{data:[{name:'11月班'},{name:'10月班'}]},class_recordings:{data:rows},'class_recordings:insert':{data:[{id:id(6)}]},'class_recordings:update':{data:[{id:id(5)}]}},
  rpc:{my_roles:{data:[{role}]},mfa_required:{data:false},my_profile:{data:{display_name:'测试教务'}},attendance_book:{data:{courses:[{title:'确信生活'}],sessions:[{id:id(7),day:'2026-11-26',course:'确信生活',lesson:7,part:'完整授课'}]}}}});
 await h.open('portal/admin/recordings/',adm('registrar'));
 h.ok('A1 list with size',(await h.txt()).includes('共 1 段，占用 22 MB')&&(await h.txt()).includes('90 分钟'));
 await h.click('#save');h.ok('A2 file required',(await h.txt()).includes('请先选择录音文件'));
 await h.setVal('#ses','0');
 h.ok('A3 choosing a class session fills everything in',await h.ev(`document.querySelector('#course').value==='确信生活'&&document.querySelector('#lesson').value==='7'&&document.querySelector('#part').value==='完整授课'&&document.querySelector('#day').value==='2026-11-26'`));
 const pick=(blob,name)=>h.ev(`(()=>{const d=new DataTransfer();d.items.add(new File([${blob}],'${name}'));document.querySelector('#file').files=d.files;return true;})()`);
 await pick(WAV(120),'录音.wav');await h.click('#save');
 const done=await until(`document.querySelector('#msg').textContent.includes('上传成功')`,20000);
 const up=(await store('upload'))[0],ins=await h.ev(`(window.__upd||[]).find(x=>x.insert)?.insert`);
 h.ok('A4 compressed to small m4a and uploaded',done&&up?.type==='audio/mp4'&&up.size<700000&&/^[0-9a-f-]{36}\.m4a$/.test(up.path),JSON.stringify(up)+await h.ev(`document.querySelector('#msg').textContent`));
 h.ok('A5 saved for the right class with duration',ins?.cohort==='10月班'&&ins.lesson_no===7&&ins.all_students===false&&ins.seconds===120&&ins.path===up?.path,JSON.stringify(ins));
 await pick(`new Blob(['not audio'])`,'x.txt');await h.setVal('#course','确信生活');await h.click('#save');await until(`document.querySelector('#msg').classList.contains('err')`);
 h.ok('A6 non-audio refused, nothing uploaded',(await h.txt()).includes('没能处理')&&(await store('upload')).length===1);
 await h.ev(`window.__SCEN.tables['class_recordings:insert']={data:null,error:{message:'x'}};true`);await pick(WAV(5),'a.wav');await h.click('#save');await until(`document.querySelector('#msg').textContent.includes('没有保存成功')`);
 h.ok('A7 failed save leaves no orphan file',(await store('remove'))[0]?.paths[0]===(await store('upload'))[1]?.path);
 await h.click('[data-do="edit"]');await h.setVal('#title','新说明');await h.click('#save');await until(`document.querySelector('#msg').textContent==='已保存。'`);
 h.ok('A8 edit details',await h.ev(`(window.__upd||[]).some(x=>x.patch?.title==='新说明'&&x.patch.lesson_no===6)`));
 await h.click('[data-do="hide"]');await sleep(150);h.ok('A9 hide',await h.ev(`(window.__upd||[]).some(x=>x.patch?.published===false)`));
 await h.shot('admin');
 await h.click('[data-do="del"]');await sleep(100);await h.click('.portal-modal [data-ok]');await sleep(200);
 h.ok('A10 delete removes file and record',(await store('remove')).some(x=>x.paths[0]==='x.m4a')&&await h.ev(`(window.__upd||[]).some(x=>x.table==='class_recordings'&&x.del)`));
 for(const width of [320,390,1280]){await h.send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:width<600});h.ok('A11 '+width+'px fits',await h.ev(`document.documentElement.scrollWidth<=innerWidth`));}
 // Cloudflare R2：数据库给出限时地址时，直接传到那里
 const r2=adm('registrar');r2.rpc.recording_url={data:'/r2-test/file.m4a'};
 await h.open('portal/admin/recordings/',r2);
 await h.ev(`window.__put=[];XMLHttpRequest.prototype.open=function(m,u){this._m=m;this._u=u};XMLHttpRequest.prototype.setRequestHeader=function(){};XMLHttpRequest.prototype.send=function(b){window.__put.push({m:this._m,u:this._u,size:b.size});Object.defineProperty(this,'status',{value:window.__putStatus||200});this.onload();};true`);
 await h.setVal('#course','确信生活');await pick(WAV(20),'a.wav');await h.click('#save');await until(`document.querySelector('#msg').textContent.includes('上传成功')`);
 h.ok('R1 goes to R2 and is recorded as such',await h.ev(`window.__put.length===1&&window.__put[0].m==='PUT'&&(window.__upd||[]).find(x=>x.insert)?.insert.store==='r2'`)&&!(await store('upload')).length);
 await h.ev(`window.__putStatus=403;true`);await h.setVal('#course','确信生活');await pick(WAV(5),'a.wav');await h.click('#save');await until(`document.querySelector('#msg').textContent.includes('没有上传成功')`);
 h.ok('R2 failed upload is not saved',await h.ev(`document.querySelector('#msg').classList.contains('err')&&(window.__upd||[]).filter(x=>x.insert).length===1`));
 const rs=stu(['student']);rs.rpc.recording_url={data:'/r2-test/file.m4a'};await h.open('portal/student/recordings/',rs);await h.click('.rc');await sleep(200);
 h.ok('R3 student plays from the timed R2 address',await h.ev(`document.querySelector('#au').getAttribute('src')==='/r2-test/file.m4a'`)&&!(await store('sign')).length);
 await h.open('portal/admin/recordings/',adm('student'));h.ok('A12 student refused',await h.ev(`!document.querySelector('#f')`));
}catch(e){h.fail(e.stack||String(e));}
process.exitCode=await h.close('CLASS RECORDINGS');
