/* 总校《入学申请表》网页版（Enos 2026-12-04：必须与桌面《AMAS_入学申请表.pdf》一致）。
   底图就是那份 PDF 的两页原样（assets/img/hq-form-1/2.jpg），文字按原表格子坐标叠上去，表格本身一笔不改。
   单份编辑页 portal/admin/inbox/form/ 与全班打印页 portal/admin/inbox/forms/ 共用：
     AmasSchoolForm.values(row)           报名记录 → 栏位值（已保存的 school_form 优先，没有的按报名资料预填）
     AmasSchoolForm.html(V, { editable }) 两页表格的 HTML（editable=false 只读，用于批量打印）
     AmasSchoolForm.mount(root)           放进页面后调用：字太多自动缩小到格子里；点格子任意处即可输入
     AmasSchoolForm.collect(root)         读回全部栏位（清空的也记下来，不会被报名资料补回去）
   坐标单位是 PDF 的点（A4 = 595.276 × 841.89，左上角为原点）。 */
(function () {
  "use strict";
  const UI = window.AmasUI, A = window.AmasAuth;
  const W = 595.276, H = 841.89;

  /* [键, 页, 上, 下, 左, 右, 说明, 对齐] */
  const F = [
    ["center", 1, 209.2, 239.2, 173.5, 324.1, "就读中心"], ["program", 1, 209.2, 239.2, 378, 529.5, "申请课程"],
    ["year", 1, 239.2, 269.2, 173.5, 324.1, "入学年度"],
    ["name_zh", 1, 279, 312.8, 173.5, 271.8, "姓名"], ["name_en", 1, 279, 312.8, 325.6, 424.5, "英文姓名"],
    ["birth", 1, 312.8, 346.5, 173.5, 271.8, "出生日期"], ["nationality", 1, 346.5, 380.2, 173.5, 271.8, "国籍"],
    ["contact", 1, 346.5, 380.2, 325.6, 424.5, "联系方式"], ["address", 1, 380.2, 414, 173.5, 424.5, "地址"],
    ["church", 1, 423, 453, 173.5, 324.1, "所属教会"], ["denomination", 1, 423, 453, 378, 529.5, "宗派"],
    ["baptism", 1, 453, 486.8, 173.5, 324.1, "受洗（坚振）日期"], ["position", 1, 453, 486.8, 378, 529.5, "现任职分·事工"],
    ["ref_name", 2, 566.9, 597.6, 173.5, 324.1, "推荐人姓名"], ["ref_title", 2, 566.9, 597.6, 378, 529.5, "推荐人职分"],
    ["ref_org", 2, 597.6, 627.5, 173.5, 324.1, "推荐人所属机构名称"], ["ref_phone", 2, 597.6, 627.5, 378, 529.5, "推荐人联系方式"],
    ["apply_date", 2, 702, 724, 208, 331, "填写日期"], ["signature", 2, 702, 724, 396, 503, "申请人", "c"],
  ];
  [516, 547.4, 579.6].forEach((t, i) => { const b = [547.4, 579.6, 611.1][i], n = "学历第 " + (i + 1) + " 行 ";
    F.push(["edu" + i + "_school", 1, t, b, 139, 269.5, n + "学校名称"], ["edu" + i + "_start", 1, t, b, 269.5, 329.4, n + "入学年份", "c"],
      ["edu" + i + "_end", 1, t, b, 329.4, 431.2, n + "毕业年份", "c"], ["edu" + i + "_degree", 1, t, b, 431.2, 529.5, n + "所获毕业证书", "c"]); });
  [641, 672.5, 704].forEach((t, i) => { const b = [672.5, 704, 736.2][i], n = "牧会经历第 " + (i + 1) + " 行 ";
    F.push(["work" + i + "_org", 1, t, b, 139, 269.5, n + "工作单位"], ["work" + i + "_title", 1, t, b, 269.5, 329.4, n + "职务", "c"],
      ["work" + i + "_y1", 1, t, b, 330, 354, n + "开始年", "c"], ["work" + i + "_m1", 1, t, b, 356, 376, n + "开始月", "c"],
      ["work" + i + "_y2", 1, t, b, 382, 406, n + "结束年", "c"], ["work" + i + "_m2", 1, t, b, 408, 428, n + "结束月", "c"],
      ["work" + i + "_years", 1, t, b, 431.2, 529.5, n + "年数", "c"]); });
  [94.8, 126.4, 158.6].forEach((t, i) => { const b = [126.4, 158.6, 190][i], n = "家庭第 " + (i + 1) + " 行 ";
    F.push(["fam" + i + "_name", 2, t, b, 139, 269.5, n + "姓名", "c"], ["fam" + i + "_birth", 2, t, b, 269.5, 399.5, n + "出生日期", "c"],
      ["fam" + i + "_faith", 2, t, b, 399.5, 529.5, n + "宗教", "c"]); });
  /* 自我介绍与信仰见证：14 条横线，行距 24.13 点；字多时一条线写两行、三行。 */
  const LINES = { k: "testimony", page: 2, top: 219.8, n: 14, gap: 24.13, l: 126, r: 522 };
  /* 勾选框 [键, 值, 页, 中心x, 中心y, 说明]；同一个键只能选一个 */
  const T = [
    ["language", "韩语", 1, 385.2, 255.4], ["language", "中文", 1, 419.9, 255.4], ["language", "English", 1, 454.6, 255.4],
    ["gender", "男", 1, 332.5, 330.6], ["gender", "女", 1, 358.6, 330.6],
    ["mat_diploma", "最终学校毕业证明", 2, 126, 650.3], ["mat_transcript", "成绩单", 2, 228.8, 650.3], ["mat_letter", "推荐信", 2, 283.8, 650.3],
    ["mat_photo", "证件照", 2, 338.6, 650.3], ["mat_degree", "最高学位证复印件", 2, 393.5, 650.3],
    ["consent", "同意为入学审核收集与使用个人信息", 2, 126, 670.3],
  ];

  const PROG = { bth: "神学学士 B.Th", pastor: "牧会者进修", preaching: "讲道学校", dip: "大学 DIP", gdip: "研究生院 G/DIP",
                 mdiv: "道学硕士 M.Div", dmin: "教牧学博士 D.Min", missionary: "宣教士训练" };
  const EDU = { secondary: "高中及以下", college: "大专", bachelor: "本科", master: "硕士及以上" };
  const NAT = { C: "中国", China: "中国", Myanmar: "缅甸" };
  const CHURCH = { tspm: "三自教会", house: "家庭教会", other: "其他" };
  const NO_ROLE = /^(无|没有|目前没有服务|信徒|平信徒)$/;

  /* 报名资料 → 表格栏位。只填有的，没有的留空给教务补。 */
  function prefill(d, row) {
    const s = (v) => String(v ?? "").trim(), role = s(d.role), year = s(d.submittedAt).slice(0, 4), cohort = s(row && row.cohort);
    const f = {
      center: "泰国清迈分院", program: PROG[d.program] || "", year: year ? year + (cohort ? "（" + cohort + "）" : "") : "",
      language: d.language === "korean" ? "韩语" : d.language === "english" ? "English" : "中文",
      name_zh: s(d.fullName), name_en: s(d.englishName), gender: d.gender === "male" ? "男" : d.gender === "female" ? "女" : "",
      birth: s(d.birth), nationality: NAT[d.nationality] || s(d.nationality), contact: [s(d.phone), s(d.email)].filter(Boolean).join("\n"),
      address: s(d.location), church: s(d.church), denomination: CHURCH[d.churchType] || "", baptism: s(d.baptismDate), position: role,
      testimony: s(d.motivation), apply_date: s(d.submittedAt).slice(0, 10), signature: s(d.fullName),
      consent: d.consent === "on" ? "同意为入学审核收集与使用个人信息" : "",
    };
    const rows = (p, keys, n) => Array.from({ length: n }, (_, i) => Object.fromEntries(keys.map((k) => [k, s(d[p + i + "_" + k])]))).filter((r) => keys.some((k) => r[k]));
    let edu = rows("edu", ["school", "start", "end", "degree"], 4);
    if (!edu.length && (d.eduSchool || d.eduLevel)) edu = [{ school: s(d.eduSchool), start: "", end: "", degree: "" }];
    if (edu.length && !edu[0].degree && d.eduLevel) edu[0].degree = EDU[d.eduLevel] || s(d.eduLevel);
    edu.slice(0, 3).forEach((r, i) => { for (const k of Object.keys(r)) f["edu" + i + "_" + k] = r[k]; });
    let work = rows("work", ["org", "title", "start", "end"], 4);
    if (!work.length && role && !NO_ROLE.test(role) && s(d.church)) work = [{ org: s(d.church), title: role, start: "", end: "" }];
    const ym = (v) => { const m = /^(\d{4})\D?(\d{1,2})?/.exec(v || ""); return m ? [m[1], m[2] ? m[2].padStart(2, "0") : ""] : ["", ""]; };
    work.slice(0, 3).forEach((r, i) => { const a = ym(r.start), b = ym(r.end), p = "work" + i + "_";
      f[p + "org"] = r.org; f[p + "title"] = r.title; f[p + "y1"] = a[0]; f[p + "m1"] = a[1]; f[p + "y2"] = b[0]; f[p + "m2"] = b[1]; });
    rows("fam", ["rel", "name", "birth", "faith"], 6).slice(0, 3).forEach((r, i) => {
      f["fam" + i + "_name"] = r.name + (r.rel ? "（" + r.rel + "）" : ""); f["fam" + i + "_birth"] = r.birth; f["fam" + i + "_faith"] = r.faith; });
    /* 介绍人一栏常写成「李牧师 081…」：电话拆到「联系方式」 */
    const ref = s(d.referrer).replace(/^-+$/, ""), ph = (/\+?\d[\d\- ]{6,}/.exec(ref) || [""])[0].trim();
    f.ref_name = ref.replace(ph, "").trim(); f.ref_phone = ph;
    return f;
  }

  const saved = (row) => row && row.school_form && Object.keys(row.school_form).length ? row.school_form : null;
  const values = (row) => Object.assign(prefill((row && row.data) || {}, row), saved(row) || {});

  const pct = (v, of) => (v / of * 100).toFixed(3) + "%";
  const box = (t, b, l, r) => 'style="top:' + pct(t, H) + ";height:" + pct(b - t, H) + ";left:" + pct(l, W) + ";width:" + pct(r - l, W) + '"';

  function html(V, opts) {
    const editable = !opts || opts.editable !== false;
    const v = (k, label) => '<div class="v" data-k="' + k + '"' + (editable ? ' contenteditable="plaintext-only" role="textbox" aria-label="' + UI.esc(label) + '"' : "") + ">" + UI.esc(V[k] || "") + "</div>";
    const page = (n) => '<div class="af-sheet"><img src="' + A.ROOT + "assets/img/hq-form-" + n + '.jpg" alt="' + (n === 1 ? "亚洲宣教神学院 入学申请表 第 1 页" : "入学申请表 第 2 页") + '">' +
      F.filter((f) => f[1] === n).map((f) => '<div class="af-c' + (f[7] === "c" ? " ctr" : "") + '" ' + box(f[2], f[3], f[4], f[5]) + ">" + v(f[0], f[6]) + "</div>").join("") +
      (LINES.page === n ? '<div class="af-lines" ' + box(LINES.top, LINES.top + LINES.n * LINES.gap, LINES.l, LINES.r) + ">" + v(LINES.k, "自我介绍与信仰见证") + "</div>" : "") +
      T.filter((t) => t[2] === n).map((t) => { const on = V[t[0]] === t[1], at = 'class="ck" data-ck="' + t[0] + '" data-v="' + UI.esc(t[1]) + '" ' + box(t[4] - 8, t[4] + 8, t[3] - 8, t[3] + 8) + ' aria-pressed="' + on + '"';
        return editable ? '<button type="button" ' + at + ' aria-label="' + UI.esc(t[1]) + '"></button>' : "<span " + at + "></span>"; }).join("") + "</div>";
    return '<div class="af-wrap">' + page(1) + page(2) + "</div>";
  }

  /* 字号从大往小试，直到放得下。字号用页宽的比例，屏幕和打印是同一个结果。 */
  function fit(el) {
    const cell = el.parentElement;
    if (cell.classList.contains("af-lines")) {
      for (const [n, fs] of [[1, 10.5], [2, 8.6], [3, 6.6], [4, 5]]) {
        cell.style.setProperty("--fs", fs); cell.style.setProperty("--lh", LINES.gap / n);
        if (el.scrollHeight <= cell.clientHeight + 2) return;
      }
      return;
    }
    for (let fs = 10.5; fs >= 5; fs -= 0.5) {
      cell.style.setProperty("--fs", fs);
      if (el.scrollHeight <= cell.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) return;
    }
  }
  function mount(root) {
    root.querySelectorAll(".af-sheet .v").forEach((el) => { fit(el); if (el.isContentEditable) el.addEventListener("input", () => fit(el)); });
    root.querySelectorAll(".af-c,.af-lines").forEach((c) => c.addEventListener("click", (e) => { if (e.target === c && c.firstChild.isContentEditable) c.firstChild.focus(); }));
  }
  function collect(root) {
    const f = {};
    root.querySelectorAll(".af-sheet .v").forEach((x) => { f[x.dataset.k] = x.innerText.replace(/\n+$/, "").trim(); });
    root.querySelectorAll(".af-sheet .ck").forEach((b) => { if (b.getAttribute("aria-pressed") === "true") f[b.dataset.ck] = b.dataset.v; else if (!(b.dataset.ck in f)) f[b.dataset.ck] = ""; });
    return f;
  }

  const CSS =
    ".af-wrap{overflow-x:auto}.af-sheet{position:relative;width:100%;min-width:640px;max-width:900px;margin:0 auto 16px;aspect-ratio:595.276/841.89;background:#fff;box-shadow:0 1px 6px #0002;container-type:inline-size;color:#111;font-family:'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif}" +
    ".af-sheet img{position:absolute;inset:0;width:100%;height:100%;display:block}" +
    ".af-c,.af-lines{position:absolute;box-sizing:border-box;overflow:hidden;font-size:calc(var(--fs,10.5)*100cqw/595.276)}" +
    ".af-c{display:flex;align-items:center;padding:0 .7cqw;cursor:text;line-height:1.2}.af-c.ctr{text-align:center;padding:0 .2cqw}" +
    ".af-lines{cursor:text;line-height:calc(var(--lh,24.13)*100cqw/595.276)}" +
    ".af-sheet .v{width:100%;min-height:1.2em;outline:none;white-space:pre-wrap;overflow-wrap:anywhere}.af-sheet .v[contenteditable]:focus{background:#fff3c4aa}" +
    ".af-sheet .ck{position:absolute;border:0;background:none;padding:0;margin:0;display:flex;align-items:center;justify-content:center;font-size:1.9cqw;line-height:1;color:#111;cursor:pointer}.af-sheet span.ck{cursor:default}" +
    ".af-sheet .ck[aria-pressed=true]::before{content:'✓'}" +
    "@media print{@page{size:A4;margin:0}html,body,.portal-shell,.pb,.pm,#main{margin:0!important;padding:0!important;max-width:none!important;width:auto!important;min-height:0!important;border:0!important;background:#fff!important}body::before{display:none!important}" +
    ".af-wrap{overflow:visible}.af-page{margin:0!important}.af-sheet{width:210mm;min-width:0;max-width:none;height:296.8mm;aspect-ratio:auto;margin:0;box-shadow:none;break-after:page;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    ".af-page:last-child .af-sheet:last-child,#main>.af-wrap .af-sheet:last-child{break-after:auto}.af-sheet .v:focus{background:none!important}}";
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  window.AmasSchoolForm = { prefill, values, saved, html, mount, collect };
})();
