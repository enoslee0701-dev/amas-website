/* 逐课考勤簿（考勤负责人页与管理后台共用）。数据来自 attendance_book RPC：
   教材 courses、名单 roster（含考勤称呼 alias、加入日期 joined_on）、上课 sessions、
   考勤 marks（含补课 makeup）、待对应的历史称呼 pending。
   统计口径与桌面《逐课考勤与补课明细》一致：缺课 = 请假 + 缺席；「—」只表示没有已知请假，不等于出席。 */
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STATUS = { "": "未登记", present: "出席", late: "迟到", excused: "请假", absent: "缺席" };
  const MAKEUP = { pending: "待补课", done: "已补课", waived: "免补" };
  const COURSE_STATUS = { done: "已完成", current: "进行中", planned: "未开始" };
  const PARTS = [["", "不分部分"], ["第1部分", "第1部分"], ["第2部分", "第2部分"], ["第3部分", "第3部分"], ["第4部分", "第4部分"], ["完整授课", "完整授课"]];
  const CELL = { present: "✓", late: "迟到", excused: "请假", absent: "缺席", unmarked: "未登记", unknown: "—", noreport: "无记录", notjoined: "未加入" };

  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const md = (d) => String(d || "").slice(5);
  const lessonLabel = (s) => (s.lesson ? "第" + s.lesson + "课" + (s.part ? " · " + s.part : "") : (s.title || "上课记录"));

  function valid(b) {
    return !!b && typeof b.cohort === "string" && ["courses", "roster", "sessions", "marks", "pending"].every((k) => Array.isArray(b[k])) &&
      b.roster.every((p) => Number.isSafeInteger(p.id) && typeof p.name === "string") &&
      b.sessions.every((s) => typeof s.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.day) && Array.isArray(s.roster)) &&
      b.marks.every((m) => typeof m.s === "string" && Number.isSafeInteger(m.id) && m.status in STATUS) &&
      b.pending.every((n) => typeof n.name === "string" && Array.isArray(n.rows));
  }

  /** 整理成页面好用的结构。people 里既有在册学员（key = 报名编号），也有待对应的历史称呼（key = "n:" + 称呼）。 */
  function prepare(b) {
    const marks = new Map();
    for (const m of b.marks) marks.set(m.s + "|" + m.id, m);
    const sessions = b.sessions.slice().sort((x, y) => x.day < y.day ? -1 : x.day > y.day ? 1 : 0);
    const people = b.roster.map((p) => ({ key: String(p.id), id: p.id, name: p.name, alias: p.alias || "", label: p.alias || p.name || "未填姓名",
      sub: p.alias && p.alias !== p.name ? p.name : "", joined_on: p.joined_on || null, current: p.current !== false, pending: false }));
    for (const n of b.pending) {
      const rows = new Map(n.rows.map((r) => [r.s, r]));
      people.push({ key: "n:" + n.name, id: null, name: n.name, alias: "", label: n.name, sub: "待对应在册学员", joined_on: n.joined_on || null, current: true, pending: true, rows });
    }
    const courses = b.courses.slice();
    for (const s of sessions) if (s.course && !courses.some((c) => c.title === s.course)) courses.push({ title: s.course, status: "done", sort: 999 });
    return { raw: b, cohort: b.cohort, admin: !!b.admin, courses, sessions, people, marks,
      byDay: (day) => sessions.filter((s) => s.day === day),
      mark: (s, p) => p.pending ? (p.rows.get(s.id) ? { status: p.rows.get(s.id).status, makeup: p.rows.get(s.id).makeup, pending: true } : null) : marks.get(s.id + "|" + p.id) || null };
  }

  /** 某人某次课的格子：present / late / excused / absent / unmarked / unknown / noreport / notjoined。 */
  function cell(book, s, p) {
    if (s.report === "no_report") return { kind: "noreport" };
    if (p.joined_on && s.day < p.joined_on) return { kind: "notjoined" };
    const m = book.mark(s, p);
    if (m && m.status) return { kind: m.status, makeup: m.makeup || "", mark: m };
    if (s.source === "import") return { kind: "unknown" };
    if (p.pending) return { kind: "unknown" };
    return s.roster.includes(p.id) || p.current ? { kind: "unmarked" } : { kind: "notjoined" };
  }

  function stats(book, p) {
    const by = {}; let missed = 0, late = 0, pending = 0, done = 0;
    for (const s of book.sessions) {
      const c = cell(book, s, p);
      if (c.kind === "excused" || c.kind === "absent") {
        missed++; by[s.course || "其他"] = (by[s.course || "其他"] || 0) + 1;
        if (c.makeup === "done" || c.makeup === "waived") done++; else pending++;
      } else if (c.kind === "late") late++;
    }
    return { by, missed, late, pending, done };
  }

  /** 补课项：每人每次缺课一行。 */
  function makeups(book) {
    const out = [];
    for (const p of book.people) for (const s of book.sessions) {
      const c = cell(book, s, p);
      if (c.kind === "excused" || c.kind === "absent") out.push({ p, s, kind: c.kind, makeup: c.makeup || "pending", on: c.mark && c.mark.makeup_on, note: (c.mark && c.mark.makeup_note) || "" });
    }
    return out.sort((a, b) => a.p.label.localeCompare(b.p.label, "zh") || (a.s.day < b.s.day ? -1 : 1));
  }

  function currentCourse(book) {
    return (book.courses.find((c) => c.status === "current") || book.courses[book.courses.length - 1] || {}).title || "";
  }
  function lastSession(book, course) {
    const list = book.sessions.filter((s) => s.course === course && s.lesson);
    return list[list.length - 1] || null;
  }
  /** 新的一天：建议的课次（同一课的下一部分，或下一课）。负责人可改。 */
  function suggest(book, course) {
    const last = lastSession(book, course);
    if (!last) return { lesson: 1, part: "" };
    const m = /^第(\d)部分$/.exec(last.part || "");
    if (m && +m[1] < 4) return { lesson: last.lesson, part: "第" + (+m[1] + 1) + "部分" };
    return { lesson: last.lesson + 1, part: "" };
  }

  function csvCell(v) { v = String(v ?? ""); if (/^[\s]*[=+@-]/.test(v) || /^[\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  function download(name, rows) {
    const blob = new Blob(["﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- 共用的表格 / 列表 ----------
  function summaryRows(book) {
    const courses = book.courses.map((c) => c.title);
    const rows = book.people.map((p) => ({ p, st: stats(book, p) })).filter((r) => r.p.current || r.st.missed || r.st.late)
      .sort((a, b) => b.st.missed - a.st.missed || a.p.label.localeCompare(b.p.label, "zh"));
    return { courses, rows };
  }
  function summaryHtml(book) {
    const { courses, rows } = summaryRows(book);
    const tot = (f) => rows.reduce((n, r) => n + f(r), 0);
    return '<div class="ab-table"><table><thead><tr><th>学员</th>' + courses.map((c) => "<th>" + esc(c) + "</th>").join("") + '<th>缺课合计</th><th>迟到</th><th>待补课</th><th>已补 / 免补</th></tr></thead><tbody>' +
      rows.map((r) => "<tr" + (r.p.pending ? ' class="ab-pending"' : "") + "><td><b>" + esc(r.p.label) + "</b>" + (r.p.sub ? "<small>" + esc(r.p.sub) + "</small>" : "") + "</td>" +
        courses.map((c) => '<td class="n">' + (r.st.by[c] || 0) + "</td>").join("") + '<td class="n"><b>' + r.st.missed + '</b></td><td class="n">' + r.st.late + '</td><td class="n' + (r.st.pending ? " warn" : "") + '">' + r.st.pending + '</td><td class="n">' + r.st.done + "</td></tr>").join("") +
      '</tbody><tfoot><tr><td>合计</td>' + courses.map((c) => '<td class="n">' + tot((r) => r.st.by[c] || 0) + "</td>").join("") + '<td class="n">' + tot((r) => r.st.missed) + '</td><td class="n">' + tot((r) => r.st.late) + '</td><td class="n">' + tot((r) => r.st.pending) + '</td><td class="n">' + tot((r) => r.st.done) + "</td></tr></tfoot></table></div>";
  }
  function summaryCsv(book) {
    const { courses, rows } = summaryRows(book);
    return [["学员", "姓名", ...courses, "缺课合计", "迟到", "待补课", "已补/免补"], ...rows.map((r) => [r.p.label, r.p.pending ? "待对应" : r.p.name, ...courses.map((c) => r.st.by[c] || 0), r.st.missed, r.st.late, r.st.pending, r.st.done])];
  }

  function matrixHtml(book, course) {
    const ss = book.sessions.filter((s) => s.course === course);
    if (!ss.length) return '<p class="ab-empty">这本教材还没有上课记录。</p>';
    const people = book.people.filter((p) => p.current || ss.some((s) => book.mark(s, p)));
    return '<div class="ab-table ab-matrix"><table><thead><tr><th>学员</th><th>缺课</th>' + ss.map((s) => "<th>" + esc(md(s.day)) + "<small>" + esc(lessonLabel(s)) + "</small></th>").join("") + "</tr></thead><tbody>" +
      people.map((p) => { let n = 0; const tds = ss.map((s) => { const c = cell(book, s, p); if (c.kind === "excused" || c.kind === "absent") n++;
        const mk = c.makeup === "done" ? '<i class="ab-mk">已补</i>' : c.makeup === "waived" ? '<i class="ab-mk">免补</i>' : "";
        return '<td class="c-' + c.kind + '">' + CELL[c.kind] + mk + "</td>"; }).join("");
        return "<tr><td><b>" + esc(p.label) + "</b>" + (p.sub ? "<small>" + esc(p.sub) + "</small>" : "") + '</td><td class="n"><b>' + n + "</b></td>" + tds + "</tr>"; }).join("") +
      "</tbody></table></div><p class=\"ab-note\">请假 / 缺席＝已报告；✓＝已登记出席；—＝没有已知请假（历史表格只记了请假，不等于出席）；无记录＝当天没有考勤报告；未加入＝该学员加入前的课。</p>";
  }
  function matrixCsv(book, course) {
    const ss = book.sessions.filter((s) => s.course === course);
    const people = book.people.filter((p) => p.current || ss.some((s) => book.mark(s, p)));
    return [["学员", ...ss.map((s) => s.day + " " + lessonLabel(s))], ...people.map((p) => [p.label, ...ss.map((s) => { const c = cell(book, s, p); return CELL[c.kind] + (c.makeup && c.makeup !== "pending" ? "（" + MAKEUP[c.makeup] + "）" : ""); })])];
  }

  function dailyRows(book) {
    return book.sessions.slice().reverse().map((s) => {
      const off = book.people.filter((p) => { const k = cell(book, s, p).kind; return k === "excused" || k === "absent"; });
      const late = book.people.filter((p) => cell(book, s, p).kind === "late");
      const unmarked = s.source === "import" || s.report === "no_report" ? 0 : book.people.filter((p) => !p.pending && cell(book, s, p).kind === "unmarked").length;
      return { s, off, late, unmarked };
    });
  }
  function dailyHtml(book, editHref) {
    const rows = dailyRows(book);
    if (!rows.length) return '<p class="ab-empty">还没有上课记录。</p>';
    return '<div class="ab-table"><table><thead><tr><th>日期</th><th>教材 · 课次</th><th>请假 / 缺席</th><th>名单</th><th>状态</th>' + (editHref ? "<th></th>" : "") + "</tr></thead><tbody>" +
      rows.map((r) => "<tr><td>" + esc(r.s.day) + "</td><td><b>" + esc(r.s.course || "（未填教材）") + "</b><small>" + esc(lessonLabel(r.s)) + "</small></td><td class=\"n\">" + (r.s.report === "no_report" ? "—" : r.off.length) + "</td><td>" +
        (r.s.report === "no_report" ? "未记录" : r.off.length ? r.off.map((p) => esc(p.label) + (book.mark(r.s, p).status === "absent" ? "（缺席）" : "")).join("、") : "无") + (r.late.length ? "<small>迟到：" + r.late.map((p) => esc(p.label)).join("、") + "</small>" : "") + (r.s.note ? "<small>" + esc(r.s.note) + "</small>" : "") + "</td><td>" +
        (r.s.report === "no_report" ? '<span class="ab-tag warn">无当日考勤报告</span>' : r.s.source === "import" ? '<span class="ab-tag">历史表格导入</span>' : r.unmarked ? '<span class="ab-tag warn">' + r.unmarked + " 人未登记</span>" : '<span class="ab-tag ok">已登记</span>') + "</td>" +
        (editHref ? '<td><a class="link" href="' + esc(editHref(r.s)) + '">修改</a></td>' : "") + "</tr>").join("") + "</tbody></table></div>";
  }
  function dailyCsv(book) {
    return [["日期", "教材", "课次 / 部分", "请假人数", "请假名单", "迟到", "记录状态", "备注"], ...dailyRows(book).map((r) => [r.s.day, r.s.course, lessonLabel(r.s), r.s.report === "no_report" ? "" : r.off.length,
      r.s.report === "no_report" ? "未记录" : r.off.map((p) => p.label).join("、") || "无", r.late.map((p) => p.label).join("、"), r.s.report === "no_report" ? "无当日考勤报告" : r.s.source === "import" ? "历史表格导入" : r.unmarked ? r.unmarked + " 人未登记" : "已登记", r.s.note || ""])];
  }

  /** 补课清单。filter: pending | done | all。按钮 data-mk 由页面绑定。 */
  function makeupHtml(book, filter) {
    const all = makeups(book), list = all.filter((x) => filter === "all" || (filter === "done" ? x.makeup !== "pending" : x.makeup === "pending"));
    const counts = { pending: all.filter((x) => x.makeup === "pending").length, done: all.filter((x) => x.makeup !== "pending").length };
    const head = '<div class="ab-seg" role="group" aria-label="补课筛选">' + [["pending", "待补课 " + counts.pending], ["done", "已补 / 免补 " + counts.done], ["all", "全部 " + all.length]].map(([v, t]) => '<button type="button" data-mkfilter="' + v + '" aria-pressed="' + (filter === v) + '">' + t + "</button>").join("") + "</div>";
    if (!list.length) return head + '<p class="ab-empty">' + (filter === "pending" ? "没有待补课的记录。" : "没有记录。") + "</p>";
    let html = head, who = null;
    for (const x of list) {
      if (who !== x.p.key) { if (who) html += "</div>"; who = x.p.key; html += '<div class="ab-mkgroup"><h3>' + esc(x.p.label) + (x.p.sub ? " <small>" + esc(x.p.sub) + "</small>" : "") + "</h3>"; }
      html += '<div class="ab-mkrow"><div><b>' + esc(md(x.s.day)) + " · " + esc(x.s.course) + " " + esc(lessonLabel(x.s)) + "</b><small>" + STATUS[x.kind] + " · " +
        (x.makeup === "pending" ? "待补课" : MAKEUP[x.makeup] + (x.on ? "（" + esc(x.on) + "）" : "")) + (x.note ? " · " + esc(x.note) : "") + "</small></div>" +
        (x.p.pending ? '<span class="ab-tag">先对应学员才能登记</span>' : x.makeup === "pending"
          ? '<span class="ab-btns"><button type="button" class="sbtn" data-mk="done" data-s="' + esc(x.s.id) + '" data-id="' + x.p.id + '">已补课</button><button type="button" class="sbtn ghost" data-mk="waived" data-s="' + esc(x.s.id) + '" data-id="' + x.p.id + '">免补</button></span>'
          : '<button type="button" class="link" data-mk="pending" data-s="' + esc(x.s.id) + '" data-id="' + x.p.id + '">撤销</button>') + "</div>";
    }
    return html + "</div>";
  }
  function makeupCsv(book) {
    return [["学员", "日期", "教材", "课次 / 部分", "考勤", "补课状态", "补课日期", "补课备注"], ...makeups(book).map((x) => [x.p.label, x.s.day, x.s.course, lessonLabel(x.s), STATUS[x.kind], MAKEUP[x.makeup], x.on || "", x.note])];
  }

  /** 名单：待对应的历史称呼 + 每位学员的考勤称呼 / 加入日期。 */
  function namesHtml(book) {
    const pend = book.people.filter((p) => p.pending), regs = book.people.filter((p) => !p.pending && p.current);
    const opts = '<option value="">选择在册学员…</option>' + regs.map((p) => '<option value="' + p.id + '">' + esc(p.name) + (p.alias ? "（现称呼：" + esc(p.alias) + "）" : "") + "</option>").join("");
    return (pend.length ? '<section class="ab-block"><h3>历史表格里还没对应的称呼（' + pend.length + '）</h3><p class="ab-note">桌面考勤表用的是群里的称呼。请选出每个称呼对应的在册学员，确认后他的请假和补课记录才会计入。</p>' +
      pend.map((p) => '<div class="ab-link"><b>' + esc(p.name) + "</b><small>" + p.rows.size + " 条请假" + (p.joined_on ? " · " + esc(p.joined_on) + " 加入" : "") + '</small><select data-link-select="' + esc(p.name) + '" aria-label="' + esc(p.name) + ' 对应的学员">' + opts + '</select><button type="button" class="sbtn" data-link="' + esc(p.name) + '">确认对应</button></div>').join("") + "</section>" : "") +
      '<section class="ab-block"><h3>点名名单（' + regs.length + ' 人）</h3><p class="ab-note">「考勤称呼」是点名时显示的名字（例如群里的昵称）；有加入日期的，之前的课显示「未加入」，不算缺课。</p>' +
      regs.map((p) => '<div class="ab-alias"><b>' + esc(p.name) + '</b><input data-alias="' + p.id + '" value="' + esc(p.alias) + '" maxlength="40" placeholder="考勤称呼" aria-label="' + esc(p.name) + ' 的考勤称呼"><input type="date" data-joined="' + p.id + '" value="' + esc(p.joined_on || "") + '" aria-label="' + esc(p.name) + ' 的加入日期"><button type="button" class="sbtn" data-alias-save="' + p.id + '">保存</button></div>').join("") + "</section>";
  }

  function coursesHtml(book) {
    return '<section class="ab-block"><h3>教材进度</h3>' + book.courses.map((c, i) => {
      const n = book.sessions.filter((s) => s.course === c.title).length, last = lastSession(book, c.title);
      return '<div class="ab-course"><input data-course-title="' + i + '" value="' + esc(c.title) + '" maxlength="60" aria-label="教材名称"><select data-course-status="' + i + '" aria-label="' + esc(c.title) + ' 的进度">' +
        Object.entries(COURSE_STATUS).map(([v, t]) => '<option value="' + v + '"' + (c.status === v ? " selected" : "") + ">" + t + "</option>").join("") + '</select><small>' + n + " 次上课" + (last ? " · 最近 " + esc(md(last.day)) + " " + esc(lessonLabel(last)) : "") + '</small><button type="button" class="sbtn" data-course-save="' + i + '">保存</button></div>';
    }).join("") + '<div class="ab-course"><input id="newCourseTitle" maxlength="60" placeholder="新教材名称，例如：门徒训练" aria-label="新教材名称"><select id="newCourseStatus" aria-label="新教材进度"><option value="planned">未开始</option><option value="current">进行中</option></select><small></small><button type="button" class="sbtn" id="newCourseAdd">添加</button></div></section>';
  }

  const ERR = { not_absent: "这条记录已不是请假或缺席，请刷新。", validation_failed: "填写的内容不符合要求，请检查后重试。", outside_roster: "这位学员不在本班名单里。",
    not_found: "记录已不存在，请刷新。", exists: "已有同名教材。", outside_cohort: "不在你负责的班级。" };
  /** 补课 / 名单对应 / 考勤称呼 / 教材 的按钮，两个页面共用。o = {book, cohort, rpc, say, confirm, busy, setBusy, makeupDate, setFilter, after} */
  function bind(root, o) {
    const q = (sel) => root.querySelector(sel);
    root.addEventListener("click", async (e) => {
      const t = e.target.closest("button"); if (!t || !root.contains(t)) return;
      const book = o.book(); if (!book) return;
      if (t.dataset.mkfilter) { o.setFilter(t.dataset.mkfilter); return; }
      let call = null, okMsg = "";
      if (t.dataset.mk) {
        const st = t.dataset.mk, s = book.sessions.find((x) => x.id === t.dataset.s);
        const on = st === "pending" ? null : (o.makeupDate ? o.makeupDate() : today());
        if (st !== "pending" && s && on < s.day) return o.say("补课日期不能早于缺课当天（" + s.day + "），请改上面的补课日期。", true);
        call = ["attendance_makeup_set", { p_session: t.dataset.s, p_submission: Number(t.dataset.id), p_status: st, p_on: on, p_note: "" }];
        okMsg = st === "done" ? "已登记补课（" + on + "）。" : st === "waived" ? "已标记免补。" : "已改回待补课。";
      } else if (t.dataset.link) {
        const name = t.dataset.link, sel = [...root.querySelectorAll("[data-link-select]")].find((x) => x.dataset.linkSelect === name), id = Number(sel && sel.value);
        if (!id) return o.say("请先选择「" + name + "」对应的学员。", true);
        const p = book.people.find((x) => x.id === id), n = book.people.find((x) => x.key === "n:" + name);
        if (!await o.confirm({ title: "确认对应", text: "把称呼「" + name + "」的 " + (n ? n.rows.size : 0) + " 条请假记录转给「" + (p ? p.name : id) + "」？确认后在这里不能撤销。", confirmLabel: "确认对应" })) return;
        call = ["attendance_link_name", { p_cohort: o.cohort(), p_name: name, p_submission: id }]; okMsg = "已对应：" + name + " → " + (p ? p.name : "");
      } else if (t.dataset.aliasSave) {
        const id = t.dataset.aliasSave;
        call = ["attendance_alias_set", { p_cohort: o.cohort(), p_submission: Number(id), p_alias: q('[data-alias="' + id + '"]').value.trim(), p_joined_on: q('[data-joined="' + id + '"]').value || null }]; okMsg = "名单已保存。";
      } else if (t.dataset.courseSave) {
        const i = Number(t.dataset.courseSave), c = book.courses[i], title = q('[data-course-title="' + i + '"]').value.trim();
        if (!title) return o.say("教材名称不能为空。", true);
        call = ["attendance_course_save", { p_cohort: o.cohort(), p_title: title, p_status: q('[data-course-status="' + i + '"]').value, p_old_title: c.title }]; okMsg = "教材已保存。";
      } else if (t.id === "newCourseAdd") {
        const title = q("#newCourseTitle").value.trim(); if (!title) return o.say("请填写教材名称。", true);
        call = ["attendance_course_save", { p_cohort: o.cohort(), p_title: title, p_status: q("#newCourseStatus").value, p_old_title: null }]; okMsg = "已添加教材。";
      }
      if (!call || o.busy()) return;
      o.setBusy(true); t.disabled = true;
      const r = await o.rpc(call[0], call[1]);
      o.setBusy(false);
      if (r.error || !r.data) { t.disabled = false; return o.say("没有收到确认，请刷新后核对是否已保存。", true); }
      if (r.data.ok !== true) { t.disabled = false; return o.say(ERR[r.data.error] || "保存失败，请重试。", true); }
      await o.after(); o.say(okMsg);
    });
  }

  const CSS = '.ab-table{overflow:auto;-webkit-overflow-scrolling:touch;border:1px solid #e1e7eb;border-radius:10px;background:#fff}.ab-table table{border-collapse:collapse;width:100%;font-size:14px}.ab-table th,.ab-table td{padding:8px 10px;border-bottom:1px solid #e8ecef;text-align:left;vertical-align:top;white-space:nowrap}.ab-table th{background:#f3f6f8;font-weight:600;position:sticky;top:0}.ab-table td small,.ab-table th small{display:block;color:#637182;font-size:12px;font-weight:400;white-space:normal}.ab-table td:nth-child(4){white-space:normal;min-width:160px}.ab-matrix td:nth-child(4){min-width:0;white-space:nowrap}.ab-table .n{text-align:center}.ab-table tfoot td{font-weight:600;background:#fafbfc}.ab-table .warn{color:#9a5b00;font-weight:600}.ab-matrix td,.ab-matrix th{text-align:center}.ab-matrix td:first-child,.ab-matrix th:first-child{text-align:left;position:sticky;left:0;background:#fff;z-index:1}.ab-matrix th:first-child{background:#f3f6f8;z-index:2}.c-excused{background:#eef3ff;color:#355a90}.c-absent{background:#fff0ef;color:#9d3830}.c-late{background:#fff6e5;color:#78520a}.c-present{color:#24573a}.c-unknown,.c-notjoined,.c-unmarked{color:#9aa5b1}.c-noreport{background:#f4f4f4;color:#8a8f96}.ab-mk{display:block;font-style:normal;font-size:11px;color:#24573a}.ab-note{font-size:13px;color:#617080;line-height:1.7}.ab-empty{color:#617080;padding:12px 0}.ab-tag{display:inline-block;font-size:12px;padding:2px 8px;border-radius:99px;background:#eef1f4;color:#4b5a69}.ab-tag.warn{background:#fff4e5;color:#8a5300}.ab-tag.ok{background:#edf6ef;color:#24573a}.ab-pending td:first-child b{color:#8a5300}.ab-seg{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.ab-seg button{border:1px solid #c7d0ca;background:#fff;border-radius:99px;padding:6px 14px;min-height:40px;font:inherit;font-size:14px;cursor:pointer}.ab-seg button[aria-pressed=true]{background:#204c40;color:#fff;border-color:#204c40}.ab-mkgroup{background:#fff;border:1px solid #e1e7eb;border-radius:12px;padding:10px 12px;margin:0 0 10px}.ab-mkgroup h3{font-size:16px;margin:2px 0 6px}.ab-mkgroup h3 small{font-weight:400;color:#8a5300;font-size:12px}.ab-mkrow{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #eef1f3}.ab-mkrow:first-of-type{border-top:0}.ab-mkrow small{display:block;color:#637182;font-size:12px;margin-top:2px}.ab-mkrow b{font-weight:600;font-size:14px}.ab-btns{display:flex;gap:6px;flex-shrink:0}.ab-btns .sbtn{min-height:40px;padding:6px 10px;white-space:nowrap}.sbtn.ghost{background:#fff}.ab-block{margin:0 0 18px}.ab-block h3{font-size:16px;margin:0 0 4px}.ab-link,.ab-alias,.ab-course{display:grid;grid-template-columns:minmax(80px,1fr) minmax(120px,2fr) auto;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #eef1f3}.ab-link small,.ab-course small{grid-column:1/-1;color:#637182;font-size:12px;order:5}.ab-link b,.ab-alias b{overflow-wrap:anywhere}.ab-alias{grid-template-columns:minmax(80px,1fr) minmax(90px,1.4fr) minmax(120px,1fr) auto}.ab-course{grid-template-columns:minmax(120px,2fr) minmax(90px,1fr) auto}.ab-course small{order:9}.ab-link select,.ab-alias input,.ab-course input,.ab-course select{min-width:0;width:100%;box-sizing:border-box;min-height:44px;border:1px solid #c6cec9;border-radius:8px;padding:8px;font:inherit;background:#fff}@media(max-width:560px){.ab-alias{grid-template-columns:1fr 1fr}.ab-alias b{grid-column:1/-1}.ab-link{grid-template-columns:1fr auto}.ab-link b{grid-column:1/-1}.ab-course{grid-template-columns:1fr auto}.ab-course input{grid-column:1/-1}.ab-mkrow{flex-wrap:wrap}.ab-btns{width:100%}.ab-btns .sbtn{flex:1}}';

  window.AmasAttendance = { esc, STATUS, MAKEUP, COURSE_STATUS, PARTS, CELL, CSS, today, md, lessonLabel, valid, prepare, cell, stats, makeups, currentCourse, lastSession, suggest, download,
    summaryHtml, summaryCsv, matrixHtml, matrixCsv, dailyHtml, dailyCsv, makeupHtml, makeupCsv, namesHtml, coursesHtml, bind };
})();
