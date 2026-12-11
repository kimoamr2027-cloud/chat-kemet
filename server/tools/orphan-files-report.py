#!/usr/bin/env python3
# 📎 تقرير الملفات غير المرتبطة — للقراءة بس (مابيمسحش ولا بيعدّل أي حاجة)
#
# الاستخدام (يفضّل على نسخة من البيانات، مثلًا نسخة احتياطية مفتوحة، مش على السيرفر الشغال):
#   python3 server/tools/orphan-files-report.py /path/to/pb_data  [--out report-dir]
#
# بيطلع:
#   1) ملفات الشات (media: صور وفويس) اللي مفيش أي رسالة ولا أي جدول تاني بيشاور عليها
#   2) ملفات على الهارد (storage) ملهاش record خالص، أو record موجود بس الملف مش هو الحالي بتاعه
#   3) ملخص: العدد، الحجم، التاريخ، والسبب — في report.md و orphans.csv
#
# الأمان: قاعدة البيانات بتتفتح read-only (mode=ro)، ومفيش أي أمر كتابة أو مسح في الملف ده.
import csv, json, os, re, sqlite3, sys, time
from collections import Counter, defaultdict

if len(sys.argv) < 2:
    print(__doc__ or "usage: orphan-files-report.py PB_DATA [--out DIR]"); sys.exit(2)
DATA = sys.argv[1]
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "."
os.makedirs(OUT, exist_ok=True)
db = sqlite3.connect("file:" + os.path.join(DATA, "data.db") + "?mode=ro", uri=True)
db.row_factory = sqlite3.Row
STORAGE = os.path.join(DATA, "storage")
ID_RE = re.compile(r"[a-z0-9]{15}")

cols = {r["name"]: (r["id"], json.loads(r["fields"])) for r in db.execute("SELECT id, name, fields FROM _collections")}
file_fields = {name: [f["name"] for f in fields if f["type"] == "file"] for name, (_, fields) in cols.items()}
file_fields = {k: v for k, v in file_fields.items() if v}

def size_of(path):
    try: return os.path.getsize(path)
    except OSError: return 0

def dir_size(path):
    total = 0
    for root, _, files in os.walk(path):
        for f in files: total += size_of(os.path.join(root, f))
    return total

# ===== ١) كل الـ IDs اللي متذكورة في أي مكان (أي عمود نصي في أي جدول غير media) =====
# أمان زيادة: لو ملف متذكور في أي حتة (رسالة، بلاغ، رسالة مثبتة، JSON...) يبقى «مستخدم»
referenced = defaultdict(set)  # id -> {"table.column", ...}
tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")]
for t in tables:
    if t == "media" or t.startswith("sqlite_") or t == "_collections":
        continue
    try:
        cinfo = db.execute(f"PRAGMA table_info([{t}])").fetchall()
    except sqlite3.Error:
        continue
    text_cols = [c["name"] for c in cinfo if (c["type"] or "").upper() in ("TEXT", "JSON", "")]
    for c in text_cols:
        for (v,) in db.execute(f"SELECT [{c}] FROM [{t}] WHERE [{c}] IS NOT NULL AND [{c}] != ''"):
            if isinstance(v, str):
                for m in ID_RE.findall(v):
                    referenced[m].add(f"{t}.{c}")

# ===== ٢) ملفات الشات (media) =====
rooms = {r[0] for r in db.execute("SELECT id FROM rooms")}
users = {r[0] for r in db.execute("SELECT id FROM users")}
media_coll = cols["media"][0]
rows = []
for m in db.execute("SELECT id, owner, type, room, chat, file, created FROM media"):
    path = os.path.join(STORAGE, media_coll, m["id"], m["file"] or "")
    refs = referenced.get(m["id"], set())
    in_msgs = any(r in ("messages.media", "dms.media") for r in refs)
    if in_msgs:
        continue
    reasons = []
    if refs:
        continue  # متذكور في مكان تاني (مثلًا بلاغ) → مستخدم، مش يتيم
    reasons.append("مفيش رسالة (غرف أو خاص) بتشاور عليه، ومش متذكور في أي جدول تاني")
    if m["room"] and m["room"] not in rooms: reasons.append("الغرفة اتمسحت")
    if m["owner"] and m["owner"] not in users: reasons.append("صاحب الملف حسابه اتمسح")
    if not m["file"] or not os.path.exists(path): reasons.append("الملف نفسه مش موجود على الهارد")
    rows.append({
        "kind": "media-record", "collection": "media", "id": m["id"], "type": m["type"], "owner": m["owner"],
        "where": ("room:" + m["room"]) if m["room"] else ("chat:" + m["chat"]), "created": m["created"],
        "bytes": size_of(path) + dir_size(os.path.join(STORAGE, media_coll, m["id"], "thumbs_" + (m["file"] or ""))),
        "reason": " · ".join(reasons),
    })

# ===== ٣) ملفات على الهارد ملهاش record، أو مش الملف الحالي =====
for name, fields in file_fields.items():
    cid = cols[name][0]
    base = os.path.join(STORAGE, cid)
    if not os.path.isdir(base):
        continue
    current = {}
    for r in db.execute(f"SELECT id, {', '.join('[' + f + ']' for f in fields)} FROM [{name}]"):
        names = set()
        for f in fields:
            v = r[f] or ""
            if v.startswith("["):
                try: names.update(json.loads(v))
                except ValueError: pass
            elif v:
                names.add(v)
        current[r["id"]] = names
    for rid in os.listdir(base):
        rdir = os.path.join(base, rid)
        if not os.path.isdir(rdir):
            continue
        if rid not in current:
            rows.append({"kind": "storage-no-record", "collection": name, "id": rid, "type": "", "owner": "", "where": "",
                         "created": time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(os.path.getmtime(rdir))),
                         "bytes": dir_size(rdir), "reason": "فولدر ملفات على الهارد والـ record بتاعه مش موجود"})
            continue
        for fn in os.listdir(rdir):
            fp = os.path.join(rdir, fn)
            if fn.startswith("thumbs_"):
                if fn[len("thumbs_"):] not in current[rid]:
                    rows.append({"kind": "old-thumbs", "collection": name, "id": rid, "type": "", "owner": "", "where": fn,
                                 "created": time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(os.path.getmtime(fp))),
                                 "bytes": dir_size(fp), "reason": "مصغّرات لملف قديم اتغيّر"})
                continue
            if os.path.isfile(fp) and fn not in current[rid] and not fn.endswith(".attrs"):
                rows.append({"kind": "old-file", "collection": name, "id": rid, "type": "", "owner": "", "where": fn,
                             "created": time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(os.path.getmtime(fp))),
                             "bytes": size_of(fp) + size_of(fp + ".attrs"), "reason": "ملف على الهارد مش هو الملف الحالي للـ record (اتغيّر أو اتشال)"})

# ===== التقرير =====
with open(os.path.join(OUT, "orphans.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=["kind", "collection", "id", "type", "owner", "where", "created", "bytes", "reason"])
    w.writeheader(); w.writerows(rows)

mb = lambda b: f"{b / 1048576:.2f} MB"
total_media = db.execute("SELECT COUNT(*) FROM media").fetchone()[0]
by_kind = Counter(r["kind"] for r in rows)
bytes_kind = Counter()
for r in rows: bytes_kind[r["kind"]] += r["bytes"]
by_month = Counter((r["created"] or "")[:7] for r in rows)
now = time.time()
def age_days(r):
    try: return (now - time.mktime(time.strptime(r["created"][:19], "%Y-%m-%d %H:%M:%S"))) / 86400
    except ValueError: return -1
ages = Counter("< 7 أيام" if age_days(r) < 7 else "7–30 يوم" if age_days(r) < 30 else "30–90 يوم" if age_days(r) < 90 else "> 90 يوم" for r in rows)
storage_total = dir_size(STORAGE)
lines = [
    "# تقرير الملفات غير المرتبطة (للقراءة فقط — لم يُحذف شيء)", "",
    f"- البيانات: `{os.path.abspath(DATA)}`",
    f"- وقت التقرير (UTC): {time.strftime('%Y-%m-%d %H:%M:%S', time.gmtime())}",
    f"- إجمالي ملفات الشات (media): {total_media}",
    f"- إجمالي حجم storage: {mb(storage_total)}",
    f"- **إجمالي غير المرتبط: {len(rows)} عنصر — {mb(sum(r['bytes'] for r in rows))}**", "",
    "## حسب النوع", "", "| النوع | العدد | الحجم | المعنى |", "|---|---|---|---|",
]
meaning = {"media-record": "ملف شات (صورة/فويس) مفيش رسالة بتشاور عليه",
           "storage-no-record": "فولدر على الهارد من غير record", "old-file": "ملف قديم لـ record (اتغيّر)", "old-thumbs": "مصغّرات لملف قديم"}
for k in ["media-record", "storage-no-record", "old-file", "old-thumbs"]:
    lines.append(f"| {k} | {by_kind.get(k, 0)} | {mb(bytes_kind.get(k, 0))} | {meaning[k]} |")
lines += ["", "## حسب شهر الرفع", "", "| الشهر | العدد |", "|---|---|"] + [f"| {k or '?'} | {v} |" for k, v in sorted(by_month.items())]
lines += ["", "## حسب العمر", "", "| العمر | العدد |", "|---|---|"] + [f"| {k} | {v} |" for k, v in ages.items()]
lines += ["", "## التحقق من عدم الارتباط", "",
          "- اتفحص كل عمود نصي/JSON في **كل** جداول قاعدة البيانات (رسايل الغرف والخاص، البلاغات، الرسايل المثبتة، البروفايلات، الهدايا، الإطارات، الغرف…) بحثًا عن ID الملف.",
          "- أي ملف ID بتاعه متذكور في أي مكان **اتشال من القائمة** (حتى لو مش في رسالة) — يعني القائمة فيها بس اللي مش متذكور في أي حتة.",
          "- الصور الشخصية (photos) متخزنة جوّه قاعدة البيانات نفسها مش ملفات، وصور الغلاف/الغرف/البوستات/الأغاني/الإيموجي بتتفحص بالـ record بتاعها (old-file / storage-no-record).",
          "", "التفاصيل الكاملة (كل ملف: ID، النوع، صاحبه، مكانه، تاريخه، حجمه، السبب) في `orphans.csv`."]
with open(os.path.join(OUT, "report.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")
print("\n".join(lines[:12]))
print(f"\nwrote {os.path.join(OUT, 'report.md')} and orphans.csv ({len(rows)} rows)")
