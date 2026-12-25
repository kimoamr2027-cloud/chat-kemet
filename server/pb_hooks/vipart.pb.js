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
  const { VA_PIECES, vaCfgWithShop, vaOut } = require(`${__hooks}/vipartlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const level = parseInt(b.level, 10), piece = String(b.piece || "")
  if (!(level >= 0 && level <= 8)) lib.fail("اختار مستوى VIP")
  if (VA_PIECES.indexOf(piece) < 0) lib.fail("نوع القطعة غلط")
  // 🎁 مستوى 0 = قطع للأعضاء (هدايا): إطار وموجة وفقاعة بس
  if (level === 0 && piece === "badge") lib.fail("الشارة لمستويات VIP بس")
  let art = [], poster = [], lite = []
  try { art = e.findUploadedFiles("art") || [] } catch (_) {}
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  try { lite = e.findUploadedFiles("lite") || [] } catch (_) {}
  if (!art.length) lib.fail("ارفع الصورة الأول")
  const r = new Record(e.app.findCollectionByNameOrId("vip_art"))
  r.set("level", level); r.set("piece", piece); r.set("name", String(b.name || "").trim().slice(0, 40)); r.set("status", "draft")
  r.set("cfg", vaCfgWithShop(e.app, e.auth.id, b.cfg, null, level)); r.set("art", art[0]); if (poster.length) r.set("poster", poster[0]); if (lite.length) r.set("lite", lite[0])
  try { e.app.save(r) } catch (err) { console.log("vipart upload: " + err); lib.fail("مقدرناش نرفع: " + err) }
  return e.json(200, vaOut(r))
}, $apis.requireAuth("users"))

// تعديل: name/cfg/status/level (+ صورة جديدة اختياري)
routerAdd("POST", "/api/kemet/vipart/update", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const { vaCfgWithShop, vaOut, vaPublishOnly } = require(`${__hooks}/vipartlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  let r
  try { r = e.app.findRecordById("vip_art", String(b.id || "")) } catch (_) { lib.fail("القطعة مش موجودة") }
  if (b.name !== undefined) r.set("name", String(b.name).trim().slice(0, 40))
  if (b.level !== undefined) { const l = parseInt(b.level, 10); if (!(l >= 0 && l <= 8)) lib.fail("اختار مستوى VIP"); if (l === 0 && r.getString("piece") === "badge") lib.fail("الشارة لمستويات VIP بس"); r.set("level", l) }
  if (b.cfg !== undefined) r.set("cfg", vaCfgWithShop(e.app, e.auth.id, b.cfg, lib.readJSON(r, "cfg"), r.getInt("level")))
  let art = [], poster = [], lite = []
  try { art = e.findUploadedFiles("art") || [] } catch (_) {}
  try { poster = e.findUploadedFiles("poster") || [] } catch (_) {}
  try { lite = e.findUploadedFiles("lite") || [] } catch (_) {}
  if (art.length) {
    r.set("art", art[0])
    if (!poster.length) r.set("poster", "")
    // ملف جديد من غير نسخة متوسطة: نشيل القديمة علشان ماتفضلش صورة قديمة
    if (!lite.length) { r.set("lite", ""); const c0 = lib.readJSON(r, "cfg") || {}; delete c0.lite; r.set("cfg", c0) }
  }
  if (lite.length) r.set("lite", lite[0])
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

// ===== ⭐ «مميز»: شراء قطعة أعضاء بالكوينز (السعر والمدة من السيرفر بس). نفس القطعة بتتجدّد، والجديدة بتتلبس =====
routerAdd("POST", "/api/kemet/memberart/buy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const { vaShop } = require(`${__hooks}/vipartlib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const id = String((e.requestInfo().body || {}).id || "")
  if (!/^ca-[a-z0-9]{15}$/.test(id)) lib.fail("قطعة غلط")
  const admin = lib.isAdmin(e.app, me.id)
  const NAMES = { frame: "إطار", wave: "موجة", bubble: "فقاعة" }
  let out = {}
  e.app.runInTransaction((tx) => {
    let a = null
    try { a = tx.findRecordById("vip_art", id.slice(3)) } catch (_) {}
    const shop = a && a.getInt("level") === 0 && a.getString("status") === "published" && vaShop((lib.readJSON(a, "cfg") || {}).shop)
    const piece = a ? a.getString("piece") : ""
    if (!shop || !NAMES[piece]) lib.fail("القطعة دي مش متاحة للبيع دلوقتي")
    const name = a.getString("name") || "قطعة مميزة"
    if (!admin) g.addCoins(tx, me.id, -shop.price, piece, "⭐ مميز: " + name + " (" + shop.days + " يوم)")
    const r = P.rec(tx, me.id)
    const now = Date.now()
    if (piece === "bubble") {
      const until = r.getString("bubble") === id && r.getInt("bubbleUntil") > now ? r.getInt("bubbleUntil") : now
      r.set("bubble", id); r.set("bubbleUntil", until + shop.days * P.DAY)
      out = { id, until: r.getInt("bubbleUntil") }
    } else {
      const F = piece === "frame" ? ["frame", "frames"] : ["wave", "waves"]
      const own = lib.readJSON(r, F[1]) || {}
      own[id] = (own[id] > now ? own[id] : now) + shop.days * P.DAY
      for (const k in own) if (own[k] <= now) delete own[k]
      r.set(F[1], own); r.set(F[0], id)
      out = { id, until: own[id] }
    }
    tx.save(r)
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))
