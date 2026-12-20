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
  // 🧩 الفيديو/الأغنية اترفعوا حتت قبل كده (videoUp/songUp) → نجمّعهم
  const ups = []
  try {
    if (!video.length && b.videoUp) { video = [C.joinParts(e.app, e.auth.id, b.videoUp, b.videoName || "video.mp4", b.videoParts)]; ups.push(b.videoUp) }
    if (!song.length && b.songUp) { song = [C.joinParts(e.app, e.auth.id, b.songUp, b.songName || "song.wav", b.songParts)]; ups.push(b.songUp) }
  } catch (err) { console.log("centry join: " + err); lib.fail("الرفع ماكملش — جرّب تاني") }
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
  } catch (err) { console.log("centry give: " + err); ups.forEach((u) => C.dropUpload(e.app, e.auth.id, u)); lib.fail(C.saveErr(err)) }
  ups.forEach((u) => C.dropUpload(e.app, e.auth.id, u))
  P.giftNotify(e.app, e.auth, to, "دخلة خاصة بيك «" + name + "»", days)
  return e.json(200, C.ceOut(e.app, out))
}, $apis.bodyLimit(64 << 20), $apis.requireAuth("users")) // 📦 الفيديو (لحد ٤٠ ميجا) + الأغنية + الصورة أكبر من حد السيرفر العادي (٣٢ ميجا)

// 🧩 حتة من ملف: up (رقم الرفع) + i (رقم الحتة) + data
routerAdd("POST", "/api/kemet/centry/chunk", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const C = require(`${__hooks}/centrylib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let data = []
  try { data = e.findUploadedFiles("data") || [] } catch (_) {}
  try { C.savePart(e.app, e.auth.id, String(b.up || ""), b.i, data[0]) } catch (err) { console.log("centry chunk: " + err); lib.fail("الحتة دي ماتحفظتش") }
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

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
  let up = ""
  if (!song.length && b.songUp) {
    try { song = [C.joinParts(e.app, e.auth.id, b.songUp, b.songName || "song.wav", b.songParts)]; up = b.songUp } catch (err) { console.log("centry join: " + err); lib.fail("الرفع ماكملش — جرّب تاني") }
  }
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
  } catch (err) { console.log("centry update: " + err); if (up) C.dropUpload(e.app, e.auth.id, up); lib.fail(C.saveErr(err)) }
  if (up) C.dropUpload(e.app, e.auth.id, up)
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
