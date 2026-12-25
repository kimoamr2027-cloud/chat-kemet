// 🗿 KEMET EMOJI STUDIO — للأدمن بس (صلاحية «content»)
// built-in: الإيموشنات المدمجة (ملفاتها في public/stickers) — السجل هنا بيغيّر حالتها/تصنيفها/حركتها/اسمها/باقتها أو يحط ملف بديل
// الرقم (sid) مابيتغيّرش أبدًا علشان الرسايل القديمة تفضل تظهر

// كل السجلات (حتى المسودات والمخفي والسلة) + إعدادات الباقات
routerAdd("GET", "/api/kemet/emoji/all", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const el = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const rows = e.app.findRecordsByFilter("emojis", "sid > 0", "sid", 5000, 0)
  return e.json(200, { rows: rows.map((r) => el.row(lib, r)), cfg: el.cfg(e.app) })
}, $apis.requireAuth("users"))

// 📊 الإحصائيات: النهارده + ٧ أيام + ٣٠ يوم + آخر يوم اتستخدم فيه
routerAdd("GET", "/api/kemet/emoji/stats", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const el = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const rows = arrayOf(new DynamicModel({ sid: 0, d1: 0, d7: 0, d30: 0, last: "" }))
  e.app.db().newQuery(`SELECT sid,
      SUM(CASE WHEN day = {:t} THEN n ELSE 0 END) AS d1,
      SUM(CASE WHEN day >= {:w} THEN n ELSE 0 END) AS d7,
      SUM(CASE WHEN day >= {:m} THEN n ELSE 0 END) AS d30,
      MAX(day) AS last
    FROM emoji_stats GROUP BY sid`).bind({ t: el.day(), w: el.day(6), m: el.day(29) }).all(rows)
  const out = {}
  for (const r of rows) out[r.sid] = [r.d1, r.d7, r.d30, r.last]
  return e.json(200, { stats: out, today: el.day() })
}, $apis.requireAuth("users"))

// رفع صور إيموشنات جديدة (multipart: files[] + cats + pk) → مسودات بأرقام جديدة من ١٠٠٠
routerAdd("POST", "/api/kemet/emoji/upload", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  let files = []
  try { files = e.findUploadedFiles("files") || [] } catch (_) {}
  if (!files.length) lib.fail("مفيش صور")
  if (files.length > 120) lib.fail("أقصى حاجة 120 في المرة")
  const b = e.requestInfo().body || {}
  let cats = []
  try { cats = JSON.parse(String(b.cats || "[]")) } catch (_) {}
  const pk = /^[a-z0-9_]{1,24}$/.test(String(b.pk || "")) ? String(b.pk) : ""
  const rows = arrayOf(new DynamicModel({ m: 0 }))
  e.app.db().newQuery("SELECT COALESCE(MAX(sid), 999) AS m FROM emojis").all(rows)
  let next = Math.max(1000, (rows[0] ? rows[0].m : 999) + 1)
  const col = e.app.findCollectionByNameOrId("emojis")
  const out = []
  for (const f of files) {
    const r = new Record(col)
    r.set("sid", next); r.set("status", "draft"); r.set("cats", (Array.isArray(cats) ? cats : []).map(String).slice(0, 6)); r.set("file", f); r.set("src", "upload"); r.set("kind", "static"); r.set("pk", pk)
    e.app.save(r); out.push(next); next++
  }
  return e.json(200, { sids: out })
}, $apis.requireAuth("users"))

// 🎞🔊🎬 إيموشن متحرك / بصوت / فيديو (multipart): sid (اختياري للتعديل) + kind + file (صورة الغلاف) + media + audio + dur + anim + pk + name + cats
routerAdd("POST", "/api/kemet/emoji/media", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const el = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const kind = String(b.kind || "")
  if (["anim", "sound", "video"].indexOf(kind) < 0) lib.fail("نوع الإيموشن غلط")
  const one = (k) => { try { return (e.findUploadedFiles(k) || [])[0] || null } catch (_) { return null } }
  const poster = one("file"), media = one("media"), audio = one("audio")
  const dur = Number(b.dur) || 0
  const MAX = { anim: 3, sound: 3, video: 5 }
  if (dur > MAX[kind] + 0.25) lib.fail(`أطول من المسموح (${MAX[kind]} ثواني) — قصّه الأول`)
  const sid = parseInt(b.sid, 10)
  let r = sid > 0 ? el.emojiRec(e.app, sid) : null
  if (sid > 0 && !r) lib.fail("الإيموشن ده مش موجود")
  if (!r) {
    if (!poster) lib.fail("ناقص صورة الغلاف")
    const rows = arrayOf(new DynamicModel({ m: 0 }))
    e.app.db().newQuery("SELECT COALESCE(MAX(sid), 999) AS m FROM emojis").all(rows)
    r = new Record(e.app.findCollectionByNameOrId("emojis"))
    r.set("sid", Math.max(1000, (rows[0] ? rows[0].m : 999) + 1)); r.set("status", "draft"); r.set("src", "upload")
  }
  if (r.getInt("sid") < 1000) lib.fail("الإيموشنات المدمجة بتفضل صور — ارفع واحد جديد")
  if (poster) r.set("file", poster)
  if (media) r.set("media", media)
  if (audio) r.set("audio", audio)
  if (kind !== "sound" && !media && !r.getString("media")) lib.fail(kind === "video" ? "ناقص ملف الفيديو" : "ناقص ملف الحركة")
  if (kind === "sound" && !audio && !r.getString("audio")) lib.fail("ناقص ملف الصوت")
  r.set("kind", kind)
  if (dur > 0) r.set("dur", Math.round(dur * 100) / 100)
  if (b.anim) { try { const a = JSON.parse(String(b.anim)); if (a && typeof a === "object") r.set("anim", a) } catch (_) {} }
  if (b.name !== undefined) r.set("name", String(b.name).slice(0, 60))
  if (/^[a-z0-9_]{1,24}$/.test(String(b.pk || ""))) r.set("pk", String(b.pk))
  if (b.cats) { try { const c = JSON.parse(String(b.cats)); if (Array.isArray(c)) r.set("cats", c.map(String).slice(0, 6)) } catch (_) {} }
  try { e.app.save(r) } catch (err) { lib.fail("مقدرناش نحفظ: " + err) }
  return e.json(200, { sid: r.getInt("sid") })
}, $apis.requireAuth("users"))

// تعديل واحد أو كذا واحد مرة واحدة: status / cats / anim / name / nameEn / short / kw / pk
// (لو مدمج ومالوش سجل بيتعمله سجل)
routerAdd("POST", "/api/kemet/emoji/update", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const sids = (Array.isArray(b.sids) ? b.sids : [b.sid]).map((x) => parseInt(x, 10)).filter((x) => x > 0).slice(0, 1000)
  if (!sids.length) lib.fail("اختار إيموشن")
  const col = e.app.findCollectionByNameOrId("emojis")
  const kw = (v) => (Array.isArray(v) ? v : String(v || "").split(/[,،\n]/)).map((x) => String(x).trim().toLowerCase().slice(0, 30)).filter(Boolean).slice(0, 30)
  e.app.runInTransaction((tx) => {
    for (const sid of sids) {
      let r = emojiRec(tx, sid)
      if (!r) {
        if (sid >= 1000) lib.fail("الإيموشن ده مش موجود")
        r = new Record(col); r.set("sid", sid); r.set("status", "published"); r.set("src", "builtin"); r.set("kind", "static")
      }
      if (b.status && ["draft", "published", "hidden"].indexOf(String(b.status)) >= 0) r.set("status", String(b.status))
      if (Array.isArray(b.cats)) r.set("cats", b.cats.map(String).slice(0, 6))
      if (Array.isArray(b.addCats)) { const c = lib.readJSON(r, "cats") || []; for (const x of b.addCats.map(String)) if (c.indexOf(x) < 0) c.push(x); r.set("cats", c.slice(0, 6)) }
      if (b.anim !== undefined) r.set("anim", b.anim)
      if (b.name !== undefined) r.set("name", String(b.name).slice(0, 60))
      if (b.nameEn !== undefined) r.set("nameEn", String(b.nameEn).slice(0, 60))
      if (b.short !== undefined) r.set("short", String(b.short).replace(/[\s:]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40))
      if (b.kw !== undefined) r.set("kw", kw(b.kw))
      if (b.pk !== undefined) { const p = String(b.pk || ""); if (p && !/^[a-z0-9_]{1,24}$/.test(p)) lib.fail("باقة غلط"); r.set("pk", p) }
      tx.save(r)
    }
  })
  return e.json(200, { ok: true, n: sids.length })
}, $apis.requireAuth("users"))

// ↕️ الترتيب جوه الباقة (بالسحب): sids بالترتيب الجديد
routerAdd("POST", "/api/kemet/emoji/order", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const sids = (Array.isArray(b.sids) ? b.sids : []).map((x) => parseInt(x, 10)).filter((x) => x > 0).slice(0, 1000)
  if (!sids.length) lib.fail("مفيش ترتيب")
  const col = e.app.findCollectionByNameOrId("emojis")
  e.app.runInTransaction((tx) => {
    sids.forEach((sid, i) => {
      let r = emojiRec(tx, sid)
      if (!r) { if (sid >= 1000) return; r = new Record(col); r.set("sid", sid); r.set("status", "published"); r.set("src", "builtin"); r.set("kind", "static") }
      if (r.getInt("ord") === i + 1) return
      r.set("ord", i + 1); tx.save(r)
    })
  })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// 🗑 حذف (لسلة المحذوفات) — واحد أو كذا واحد. بيختفي من عند الأعضاء على طول، ويرجع بـ «استرجاع»
routerAdd("POST", "/api/kemet/emoji/trash", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  const ol = require(`${__hooks}/ownerlib.js`)
  if (!ol.can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const sids = (Array.isArray(b.sids) ? b.sids : [b.sid]).map((x) => parseInt(x, 10)).filter((x) => x > 0).slice(0, 1000)
  if (!sids.length) lib.fail("اختار إيموشن")
  const back = !!b.restore
  const col = e.app.findCollectionByNameOrId("emojis")
  e.app.runInTransaction((tx) => {
    for (const sid of sids) {
      let r = emojiRec(tx, sid)
      if (!r) { if (back || sid >= 1000) continue; r = new Record(col); r.set("sid", sid); r.set("src", "builtin"); r.set("kind", "static") }
      if (back) { if (r.getString("status") === "trash") r.set("status", sid < 1000 ? "published" : "draft") } else r.set("status", "trash")
      tx.save(r)
    }
  })
  try { ol.audit(e.app, e.auth.id, "emoji", back ? "restore" : "trash", sids.slice(0, 20).join(","), { n: sids.length }) } catch (_) {}
  return e.json(200, { ok: true, n: sids.length })
}, $apis.requireAuth("users"))

// ❌ حذف نهائي من السلة — للإيموشنات الجديدة بس (١٠٠٠+). المدمج ملفه في الموقع فبيفضل في السلة
routerAdd("POST", "/api/kemet/emoji/purge", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  const ol = require(`${__hooks}/ownerlib.js`)
  if (!ol.can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const sids = (Array.isArray(b.sids) ? b.sids : [b.sid]).map((x) => parseInt(x, 10)).filter((x) => x >= 1000).slice(0, 1000)
  let n = 0
  for (const sid of sids) {
    const r = emojiRec(e.app, sid)
    if (!r || r.getString("status") !== "trash") continue
    e.app.delete(r); n++
  }
  if (!n) lib.fail("مفيش حاجة تتحذف نهائي (لازم تكون في السلة ومن الإيموشنات الجديدة)")
  try { ol.audit(e.app, e.auth.id, "emoji", "purge", sids.slice(0, 20).join(","), { n }) } catch (_) {}
  return e.json(200, { ok: true, n })
}, $apis.requireAuth("users"))

// 🗂 الباقات (الاسم/الإنجليزي/الأيقونة/الترتيب/مخفية) + مهلة الإيموشن الصوتي
routerAdd("POST", "/api/kemet/emoji/cfg", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const el = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const cur = el.cfg(e.app)
  if (Array.isArray(b.packs)) {
    const seen = {}
    cur.packs = b.packs.slice(0, 40).map((p) => ({
      k: String(p.k || ""), name: String(p.name || "").trim().slice(0, 24), nameEn: String(p.nameEn || "").trim().slice(0, 24),
      icon: parseInt(p.icon, 10) > 0 ? parseInt(p.icon, 10) : 0, emo: String(p.emo || "").slice(0, 8), off: !!p.off,
    })).filter((p) => {
      if (!/^[a-z0-9_]{1,24}$/.test(p.k) || seen[p.k]) return false
      if (!p.name) lib.fail("كل باقة لازم ليها اسم")
      if (!lib.clean(e.app, p.name)) lib.fail("اسم الباقة فيه كلمة ممنوعة")
      seen[p.k] = 1; return true
    })
  }
  if (b.soundCd !== undefined) { const s = parseInt(b.soundCd, 10); if (!(s >= 0 && s <= 120)) lib.fail("المهلة من 0 لـ 120 ثانية"); cur.soundCd = s }
  const r = e.app.findRecordById("config", "emojipro")
  r.set("data", cur); e.app.save(r)
  return e.json(200, { ok: true, cfg: cur })
}, $apis.requireAuth("users"))

// استبدال الصورة (multipart: sid + file) — النسخة الأصلية بتفضل زي ما هي وتترجع بـ restore
routerAdd("POST", "/api/kemet/emoji/replace", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const sid = parseInt(b.sid, 10)
  let files = []
  try { files = e.findUploadedFiles("file") || [] } catch (_) {}
  if (!(sid > 0) || !files.length) lib.fail("ناقص الإيموشن أو الصورة")
  let r = emojiRec(e.app, sid)
  if (!r) {
    if (sid >= 1000) lib.fail("الإيموشن ده مش موجود")
    r = new Record(e.app.findCollectionByNameOrId("emojis")); r.set("sid", sid); r.set("status", "published"); r.set("src", "builtin"); r.set("kind", "static")
  }
  r.set("file", files[0])
  e.app.save(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// رجوع للأصل (للمدمج: يشيل الملف البديل)
routerAdd("POST", "/api/kemet/emoji/restore", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const sid = parseInt((e.requestInfo().body || {}).sid, 10)
  const r = emojiRec(e.app, sid)
  if (!r) return e.json(200, { ok: true })
  if (sid >= 1000) lib.fail("الإيموشن الجديد مالوش نسخة مدمجة — استبدله بصورة تانية")
  r.set("file", null); r.set("anim", null)
  e.app.save(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
