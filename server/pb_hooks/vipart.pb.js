// 👑 قطع VIP من لوحة الأدمن (إطار/موجة/فقاعة/شارة لكل مستوى) — للي معاه صلاحية «المحتوى» بس
// مفيش أي تعديل على أسعار VIP أو المحفظة أو الاشتراكات: دي صور بتتعرض بدل الصور الأصلية

routerAdd("GET", "/api/kemet/vipart/all", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { vaOut } = require(`${__hooks}/vipartlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  return e.json(200, e.app.findRecordsByFilter("vip_art", "id != ''", "level,piece,-updated", 500, 0).map(vaOut))
}, $apis.requireAuth("users"))

// multipart: art (+poster) + level + piece + name + cfg → مسودة
routerAdd("POST", "/api/kemet/vipart/upload", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { VA_PIECES, vaCfg, vaOut } = require(`${__hooks}/vipartlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const level = parseInt(b.level, 10), piece = String(b.piece || "")
  if (!(level >= 0 && level <= 6)) lib.fail("اختار مستوى VIP")
  if (VA_PIECES.indexOf(piece) < 0) lib.fail("نوع القطعة غلط")
  // 🎁 مستوى 0 = قطع للأعضاء (هدايا): إطار وموجة وفقاعة بس
  if (level === 0 && piece === "badge") lib.fail("الشارة لمستويات VIP بس")
  let art = [], poster = []
  try { art = e.findUploadedFiles("art") || [] } catch (_) {}
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  if (!art.length) lib.fail("ارفع الصورة الأول")
  const r = new Record(e.app.findCollectionByNameOrId("vip_art"))
  r.set("level", level); r.set("piece", piece); r.set("name", String(b.name || "").trim().slice(0, 40)); r.set("status", "draft")
  r.set("cfg", vaCfg(b.cfg)); r.set("art", art[0]); if (poster.length) r.set("poster", poster[0])
  try { e.app.save(r) } catch (err) { console.log("vipart upload: " + err); lib.fail("مقدرناش نرفع: " + err) }
  return e.json(200, vaOut(r))
}, $apis.requireAuth("users"))

// تعديل: name/cfg/status/level (+ صورة جديدة اختياري)
routerAdd("POST", "/api/kemet/vipart/update", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { vaCfg, vaOut, vaPublishOnly } = require(`${__hooks}/vipartlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("vip_art", String(b.id || "")) } catch (_) { lib.fail("القطعة مش موجودة") }
  if (b.name !== undefined) r.set("name", String(b.name).trim().slice(0, 40))
  if (b.cfg !== undefined) r.set("cfg", vaCfg(b.cfg))
  if (b.level !== undefined) { const l = parseInt(b.level, 10); if (!(l >= 0 && l <= 6)) lib.fail("اختار مستوى VIP"); if (l === 0 && r.getString("piece") === "badge") lib.fail("الشارة لمستويات VIP بس"); r.set("level", l) }
  let art = [], poster = []
  try { art = e.findUploadedFiles("art") || [] } catch (_) {}
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  if (art.length) {
    r.set("art", art[0])
    if (!poster.length) r.set("poster", "")
  }
  if (poster.length) r.set("poster", poster[0])
  if (b.status !== undefined) {
    const st = String(b.status)
    if (["draft", "published", "hidden"].indexOf(st) < 0) lib.fail("حالة غلط")
    r.set("status", st)
  }
  e.app.runInTransaction((tx) => {
    tx.save(r)
    if (r.getString("status") === "published") vaPublishOnly(tx, r)
  })
  return e.json(200, vaOut(r))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/vipart/delete", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("vip_art", String(b.id || "")) } catch (_) { lib.fail("القطعة مش موجودة") }
  e.app.delete(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
