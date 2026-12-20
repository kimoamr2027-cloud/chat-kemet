/// <reference path="../pb_data/types.d.ts" />
// 🎬 الدخلات الخاصة — للأدمن بس (نفس صلاحية هدايا الفيديو «content»)
// الأدمن بيكتب رقم العضو ويرفع فيديو بخلفية خضرا → بيتشال الأخضر وقت العرض، والدخلة بتروح حقيبة العضو وتشتغل

routerAdd("GET", "/api/kemet/centry/all", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const C = require(`${__hooks}/centrylib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const rows = e.app.findRecordsByFilter("centries", "id != ''", "-created", 300, 0)
  return e.json(200, rows.map((r) => C.ceOut(e.app, r)))
}, $apis.requireAuth("users"))

// multipart: to (رقم العضو) + video + poster + name + days + cfg
routerAdd("POST", "/api/kemet/centry/give", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const C = require(`${__hooks}/centrylib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const raw = String(b.to == null ? "" : b.to).trim()
  if (!raw) lib.fail("اكتب رقم العضو")
  let to = null
  try { to = /^[0-9]{1,9}$/.test(raw) ? e.app.findFirstRecordByFilter("users", "num = {:n}", { n: parseInt(raw, 10) }) : e.app.findRecordById("users", raw) } catch (_) { lib.fail("مفيش عضو بالرقم ده") }
  if (to.getBool("guest")) lib.fail("العضو ده لسه زائر — لازم يسجّل الأول")
  let video = [], poster = [], song = []
  try { video = e.findUploadedFiles("video") || [] } catch (_) {}
  try { song = e.findUploadedFiles("song") || [] } catch (_) {}
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  if (!video.length) lib.fail("ارفع فيديو الدخلة")
  const days = C.daysOf(b.days)
  const name = String(b.name || "").trim().slice(0, 40) || ("دخلة " + to.getString("name")).slice(0, 40)
  let out = null
  try {
  e.app.runInTransaction((tx) => {
    const r = new Record(tx.findCollectionByNameOrId("centries"))
    r.set("uid", to.id); r.set("uname", to.getString("name").slice(0, 60)); r.set("name", name)
    r.set("cfg", C.entryCfg(b.cfg)); r.set("video", video[0]); r.set("by", e.auth.id)
    if (poster.length) r.set("poster", poster[0])
    if (song.length) r.set("song", song[0])
    tx.save(r)
    C.grantDays(tx, to.id, r.id, days, b.wear !== false && String(b.wear) !== "false")
    out = r
  })
  } catch (err) { console.log("centry give: " + err); lib.fail(C.saveErr(err)) }
  P.giftNotify(e.app, e.auth, to, "دخلة خاصة بيك «" + name + "»", days)
  return e.json(200, C.ceOut(e.app, out))
}, $apis.bodyLimit(64 << 20), $apis.requireAuth("users")) // 📦 الفيديو (لحد ٤٠ ميجا) + الأغنية + الصورة أكبر من حد السيرفر العادي (٣٢ ميجا)

// تعديل: name / cfg / addDays (تمديد) / wear (تشغيلها للعضو) / song (أغنية جديدة) / noSong (شيل الأغنية)
routerAdd("POST", "/api/kemet/centry/update", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const C = require(`${__hooks}/centrylib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("centries", String(b.id || "")) } catch (_) { lib.fail("الدخلة مش موجودة") }
  let song = []
  try { song = e.findUploadedFiles("song") || [] } catch (_) {}
  const wear = b.wear === true || String(b.wear) === "true"
  try {
  e.app.runInTransaction((tx) => {
    if (song.length) r.set("song", song[0])
    else if (b.noSong === true || String(b.noSong) === "true") r.set("song", "")
    if (b.name !== undefined) { const n = String(b.name).trim().slice(0, 40); if (n) r.set("name", n) }
    if (b.cfg !== undefined) r.set("cfg", C.entryCfg(b.cfg))
    tx.save(r)
    const add = parseInt(b.addDays, 10) || 0
    if (add > 0 || wear) C.grantDays(tx, r.getString("uid"), r.id, add > 0 ? C.daysOf(add) : 0, wear)
  })
  } catch (err) { console.log("centry update: " + err); lib.fail(C.saveErr(err)) }
  return e.json(200, C.ceOut(e.app, r))
}, $apis.bodyLimit(64 << 20), $apis.requireAuth("users")) // 📦 الفيديو (لحد ٤٠ ميجا) + الأغنية + الصورة أكبر من حد السيرفر العادي (٣٢ ميجا)

// حذف: بتتشال من حقيبة العضو كمان
routerAdd("POST", "/api/kemet/centry/delete", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const C = require(`${__hooks}/centrylib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("centries", String(b.id || "")) } catch (_) { lib.fail("الدخلة مش موجودة") }
  e.app.runInTransaction((tx) => {
    C.revoke(tx, r.getString("uid"), r.id)
    tx.delete(r)
  })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
