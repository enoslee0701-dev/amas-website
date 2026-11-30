#!/usr/bin/env python3
"""把《AMAS_逐课考勤与补课明细.xlsx》导入后台考勤簿（amas-staging，只做一次）。

  python3 scripts/import-attendance-xlsx.py <xlsx> --cohort 10月班 [--link 称呼=报名编号 ...] [--joined 称呼=YYYY-MM-DD ...] [--apply]

- 读「逐日考勤」：每行一次正式授课（日期、教材、课次 / 部分、请假名单、记录状态）。
- 读「…矩阵」：表里出现过的全部称呼；「未加入」的列确定加入日期（也可用 --joined 指定）。
- 请假 → 请假（excused）+ 待补课；「—」不写入（只代表没有已知请假，不等于出席）；
  「无当日考勤报告」的那天记为 no_report。
- 称呼先进待对应区；--link 指定的立即对应到在册学员，其余由负责人在后台对应。
- 不带 --apply 只打印将要执行的 SQL 摘要。学员数据不写进仓库。
"""
import argparse, json, re, subprocess, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

NS = {"a": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
REF = "sdrwyebizfdwldlfjyim"


def sheets(path):
    z = zipfile.ZipFile(path)
    ss = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("a:si", NS):
            ss.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["a"])))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    out = {}
    for sh in wb.find("a:sheets", NS):
        t = rels[sh.get("{%s}id" % NS["r"])].lstrip("/")
        t = t if t.startswith("xl/") else "xl/" + t
        rows = []
        for row in ET.fromstring(z.read(t)).iter("{%s}row" % NS["a"]):
            cells = {}
            for c in row.findall("a:c", NS):
                v = c.find("a:v", NS)
                val = v.text if v is not None else ""
                if c.get("t") == "s" and val:
                    val = ss[int(val)]
                if c.get("t") == "inlineStr":
                    val = "".join(x.text or "" for x in c.iter("{%s}t" % NS["a"]))
                col = re.match(r"[A-Z]+", c.get("r")).group(0)
                cells[col] = (val or "").strip()
            rows.append(cells)
        out[sh.get("name")] = rows
    return out


def lit(v):
    if v is None:
        return "null"
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def parse(path):
    book = sheets(path)
    daily = book["逐日考勤"]
    head = next(i for i, r in enumerate(daily) if r.get("A") == "日期")
    lessons = []
    for r in daily[head + 1:]:
        if not re.match(r"^\d{4}-\d{2}-\d{2}$", r.get("A", "")):
            continue
        m = re.match(r"第(\d+)课(?:\s*·\s*(.+))?$", r.get("C", ""))
        if not m:
            sys.exit("看不懂课次：" + r.get("C", ""))
        names = [] if r.get("E", "") in ("", "无", "未记录") else [n.strip() for n in re.split(r"[、,，]", r["E"]) if n.strip()]
        no_report = "无当日考勤报告" in r.get("F", "")
        if not no_report and r.get("D") and int(float(r["D"])) != len(names):
            sys.exit(f"{r['A']} 请假人数 {r['D']} 与名单 {len(names)} 人不一致")
        lessons.append({"day": r["A"], "course": r["B"], "lesson": int(m.group(1)), "part": (m.group(2) or "").strip(),
                        "no_report": no_report, "names": names})
    # 全部称呼与加入日期：矩阵里「未加入」之后的第一节课即加入。
    people, joined = [], {}
    for title, rows in book.items():
        if not title.endswith("矩阵"):
            continue
        hi = next(i for i, r in enumerate(rows) if r.get("A") == "学员")
        cols = [c for c in sorted(rows[hi], key=lambda c: (len(c), c)) if c not in ("A", "B")]
        days = [rows[hi][c].split("\n")[0].strip() for c in cols]
        for r in rows[hi + 1:]:
            n = r.get("A", "")
            if not n:
                continue
            if n not in people:
                people.append(n)
            vals = [r.get(c, "") for c in cols]
            if "未加入" in vals:
                k = max(i for i, v in enumerate(vals) if v == "未加入")
                if k + 1 < len(vals):
                    md = days[k + 1]
                    full = next(l["day"] for l in lessons if l["day"].endswith(md))
                    joined[n] = max(joined.get(n, full), full)
    notes = {}
    if "统计说明" in book:
        for r in book["统计说明"]:
            a, b = r.get("A", ""), r.get("B", "")
            m = re.match(r"^(\d{1,2})月(\d{1,2})日$", a)
            if m:
                key = f"-{int(m.group(1)):02d}-{int(m.group(2)):02d}"
                day = next((l["day"] for l in lessons if l["day"].endswith(key)), None)
                if day:
                    notes[day] = b
    for l in lessons:
        for n in l["names"]:
            if n not in people:
                people.append(n)
    return lessons, people, joined, notes


def build_sql(cohort, lessons, people, joined, notes, links, progress):
    courses = []
    for l in lessons:
        if l["course"] not in courses:
            courses.append(l["course"])
    q = [f"do $$ begin if exists(select 1 from public.cohort_sessions where cohort={lit(cohort)} and source='import') then raise exception 'already_imported'; end if; end $$;"]
    for i, c in enumerate(courses):
        status = "current" if i == len(courses) - 1 else "done"
        n = max(l["lesson"] for l in lessons if l["course"] == c) if status == "done" else None
        q.append(f"insert into public.cohort_courses(cohort,title,status,sort,lessons) values({lit(cohort)},{lit(c)},'{status}',{i + 1},{lit(n)}) on conflict(cohort,title) do update set status=excluded.status,sort=excluded.sort,lessons=excluded.lessons,updated_at=now();")
    for p in people:
        q.append(f"insert into amas_private.attendance_import_names(cohort,raw_name,joined_on) values({lit(cohort)},{lit(p)},{lit(joined.get(p))});")
    for l in lessons:
        note = notes.get(l["day"], "当日没有考勤报告" if l["no_report"] else "")
        title = f"{l['course']} 第{l['lesson']}课" + (f" · {l['part']}" if l["part"] else "")
        q.append("with s as (insert into public.cohort_sessions(cohort,held_on,title,source,note,course,lesson_no,lesson_part,report_status) values("
                 f"{lit(cohort)},{lit(l['day'])},{lit(title)},'import',{lit(note)},{lit(l['course'])},{l['lesson']},{lit(l['part'])},'{'no_report' if l['no_report'] else 'recorded'}') returning id)"
                 + (" insert into amas_private.attendance_import_marks(cohort,raw_name,session_id,status,makeup_status) select "
                    f"{lit(cohort)},n,s.id,'excused','pending' from s, unnest(array[{','.join(lit(n) for n in l['names'])}]::text[]) n;" if l["names"] else " select 1 from s;"))
    for name, sub in links.items():
        q.append(f"do $$ begin if amas_private.attendance_import_apply({lit(cohort)},{lit(name)},{int(sub)})<0 then raise exception 'unknown name %',{lit(name)}; end if; end $$;")
    if progress:
        q.append(f"update public.submission_cohorts set progress={lit(progress)} where name={lit(cohort)};")
    return "begin;\n" + "\n".join(q) + "\ncommit;\n"


def run(sql):
    # 用系统 curl（系统证书库）；令牌从文件读，经 stdin 传给 curl，不出现在命令行。
    token = (Path.home() / ".config/amas/supabase-token").read_text().strip()
    cfg = f'header = "Authorization: Bearer {token}"\nheader = "Content-Type: application/json"\n'
    body = json.dumps({"query": sql})
    import tempfile, os
    with tempfile.NamedTemporaryFile("w", delete=False, suffix=".json") as f:
        f.write(body); tmp = f.name
    try:
        r = subprocess.run(["curl", "-sS", "-K", "-", "-X", "POST", f"https://api.supabase.com/v1/projects/{REF}/database/query", "--data", "@" + tmp],
                           input=cfg, capture_output=True, text=True, check=True)
    finally:
        os.unlink(tmp)
    return r.stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("xlsx"); ap.add_argument("--cohort", required=True)
    ap.add_argument("--link", action="append", default=[]); ap.add_argument("--joined", action="append", default=[])
    ap.add_argument("--progress", default=""); ap.add_argument("--apply", action="store_true")
    a = ap.parse_args()
    lessons, people, joined, notes = parse(a.xlsx)
    for j in a.joined:
        n, d = j.split("=", 1); joined[n] = d
    links = dict(x.split("=", 1) for x in a.link)
    unknown = [n for n in links if n not in people]
    if unknown:
        sys.exit("表里没有这些称呼：" + "、".join(unknown))
    leaves = sum(len(l["names"]) for l in lessons)
    print(f"上课 {len(lessons)} 次（无报告 {sum(l['no_report'] for l in lessons)} 天）· 称呼 {len(people)} 个 · 请假 {leaves} 人次 · 立即对应 {len(links)} 个")
    print("加入日期：", joined or "无"); print("备注：", notes or "无")
    sql = build_sql(a.cohort, lessons, people, joined, notes, links, a.progress)
    if not a.apply:
        print("\n（未执行，加 --apply 才写入）"); return
    print(run(sql))


if __name__ == "__main__":
    main()
