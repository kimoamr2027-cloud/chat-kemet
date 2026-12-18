// 🗿 KEMET EMOJI STUDIO — للأدمن بس
// built-in: الإيموشنات المدمجة (ملفاتها في public/stickers) — السجل هنا بيغيّر حالتها/تصنيفها/حركتها أو يحط ملف بديل

// كل السجلات (حتى المسودات والمخفي)
routerAdd("GET", "/api/kemet/emoji/all", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const rows = e.app.findRecordsByFilter("emojis", "sid > 0", "sid", 2000, 0)
  return e.json(200, rows.map((r) => ({ id: r.id, sid: r.getInt("sid"), status: r.getString("status"), cats: lib.readJSON(r, "cats") || [], anim: lib.readJSON(r, "anim") || null, name: r.getString("name"), file: r.getString("file"), src: r.getString("src"), col: r.collection().id })))
}, $apis.requireAuth("users"))

// رفع إيموشنات جديدة (multipart: files[] + cats) → مسودات بأرقام جديدة من ١٠٠٠
routerAdd("POST", "/api/kemet/emoji/upload", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  let files = []
  try { files = e.findUploadedFiles("files") || [] } catch (_) {}
  if (!files.length) lib.fail("مفيش صور")
  if (files.length > 120) lib.fail("أقصى حاجة 120 في المرة")
  const b = e.requestInfo().body || {}
  let cats = []
  try { cats = JSON.parse(String(b.cats || "[]")) } catch (_) {}
  const rows = arrayOf(new DynamicModel({ m: 0 }))
  e.app.db().newQuery("SELECT COALESCE(MAX(sid), 999) AS m FROM emojis").all(rows)
  let next = Math.max(1000, (rows[0] ? rows[0].m : 999) + 1)
  const col = e.app.findCollectionByNameOrId("emojis")
  const out = []
  for (const f of files) {
    const r = new Record(col)
    r.set("sid", next); r.set("status", "draft"); r.set("cats", cats.slice(0, 6)); r.set("file", f); r.set("src", "upload")
    e.app.save(r); out.push(next); next++
  }
  return e.json(200, { sids: out })
}, $apis.requireAuth("users"))

// تعديل: status / cats / anim / name (لو مدمج ومالوش سجل بيتعمله سجل)
routerAdd("POST", "/api/kemet/emoji/update", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { emojiRec } = require(`${__hooks}/emojilib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const sids = (Array.isArray(b.sids) ? b.sids : [b.sid]).map((x) => parseInt(x, 10)).filter((x) => x > 0).slice(0, 500)
  if (!sids.length) lib.fail("اختار إيموشن")
  const col = e.app.findCollectionByNameOrId("emojis")
  for (const sid of sids) {
    let r = emojiRec(e.app, sid)
    if (!r) {
      if (sid >= 1000) lib.fail("الإيموشن ده مش موجود")
      r = new Record(col); r.set("sid", sid); r.set("status", "published"); r.set("src", "builtin")
    }
    if (b.status && ["draft", "published", "hidden"].indexOf(String(b.status)) >= 0) r.set("status", String(b.status))
    if (Array.isArray(b.cats)) r.set("cats", b.cats.map(String).slice(0, 6))
    if (b.anim !== undefined) r.set("anim", b.anim)
    if (b.name !== undefined) r.set("name", String(b.name).slice(0, 60))
    try { e.app.save(r) } catch (err) { console.log("emoji save: " + err); lib.fail("مقدرناش نحفظ: " + err) }
  }
  return e.json(200, { ok: true })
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
    r = new Record(e.app.findCollectionByNameOrId("emojis")); r.set("sid", sid); r.set("status", "published"); r.set("src", "builtin")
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
