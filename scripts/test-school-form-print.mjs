// 入学申请表打印：必须与总校 PDF 原表一样 —— 每人正好两页 A4，底图满版，字不溢出格子。
import fs from "node:fs";import os from "node:os";import path from "node:path";
import {startHarness} from "./lib/sis-harness.mjs";
const h=await startHarness({profilePrefix:"amas-form-print-"});
const long="我在主里信主多年，愿意委身受装备，服事教会。".repeat(24);
const row=i=>({id:i,name:"测试学员"+i,cohort:"10月班",school_form:{},data:{fullName:"测试学员"+i,englishName:"A Rather Long English Name",gender:"male",birth:"1990-05",nationality:"C",phone:"+66 000 000 0000",email:"a-very-long-address.example@example.invalid",
 location:"泰国清迈府某某区某某路某某小区某某号",church:"测试教会",churchType:"house",baptismDate:"2010-01",role:"同工",program:"bth",eduSchool:"某某大学某某学院某某专业某某方向",eduLevel:"bachelor",motivation:long,referrer:"李牧师 081-000-0000",consent:"on",submittedAt:"2026-10-20T00:00:00Z"}});
const scen=d=>({session:{user:{id:"x"}},aal:"aal2",rpc:{my_roles:{data:[{role:"super_admin"}]},my_profile:{data:{display_name:"测试"}},mfa_required:{data:false}},tables:{submissions:{data:d}}});
const pages=async name=>{const r=await h.send("Page.printToPDF",{preferCSSPageSize:true,printBackground:false});const b=Buffer.from(r.result.data,"base64");
 if(process.env.PDF_DIR)fs.writeFileSync(path.join(process.env.PDF_DIR,name+".pdf"),b);return (b.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g)||[]).length;};
try{
 await h.send("Emulation.setDeviceMetricsOverride",{width:1200,height:900,deviceScaleFactor:1,mobile:false});
 await h.open("portal/admin/inbox/form/?id=1",scen(row(1)));
 h.ok("P1 单份打印正好 2 页",await pages("single")===2);
 const over=`[...document.querySelectorAll(".af-sheet .v")].filter(e=>e.scrollHeight>e.parentElement.clientHeight+2).map(e=>e.dataset.k).join()`;
 const o=await h.ev(over);h.ok("P2 字多时自动缩小，没有一格溢出",o==="",o);
 await h.open("portal/admin/inbox/forms/?cohort=10%E6%9C%88%E7%8F%AD",scen([row(1),row(2),row(3)]));
 h.ok("P3 全班 3 人打印正好 6 页",await pages("class")===6);
 const desk=path.join(os.homedir(),"Desktop/AMAS_入学申请表.pdf"),site="assets/files/AMAS-application-form.pdf";
 h.ok("P4 官网有总校原表 PDF",fs.readFileSync(site).subarray(0,5).toString()==="%PDF-");
 if(fs.existsSync(desk))h.ok("P5 官网下载的与桌面原件逐字节相同",fs.readFileSync(desk).equals(fs.readFileSync(site)));
}catch(e){h.fail(e.stack||e.message);}
process.exit((await h.close("SCHOOL FORM PRINT"))?1:0);
