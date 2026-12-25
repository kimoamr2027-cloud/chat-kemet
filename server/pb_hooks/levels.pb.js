/// <reference path="../pb_data/types.d.ts" />
// ⭐ إعدادات المستويات من لوحة الأدمن (الحسبة في levellib.js)
// الأدمن الكامل أو المالك يعدّلوا، والفريق بصلاحية «الإحصائيات» يشوف بس

routerAdd("GET", "/api/kemet/admin/levels", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const edit = lib.isAdmin(e.app, e.auth.id) || O.isOwner(e.app, e.auth.id)
  if (!edit && !O.can(e.app, e.auth.id, "stats")) lib.forbid()
  const L = require(`${__hooks}/levellib.js`)
  return e.json(200, { edit, cfg: L.cfg(e.app), def: L.DEF(), hard: L.HARD, stats: L.stats(e.app), history: L.history(e.app), changes: L.changes(e.app) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/levels", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  const b = e.requestInfo().body || {}
  const L = require(`${__hooks}/levellib.js`)
  const c = L.save(e.app, e.auth, b, Number.isInteger(b.restore) ? b.restore : null)
  return e.json(200, { cfg: c })
}, $apis.requireAuth("users"))

// مستوى عضو معين (بالـ ID الرقمي أو الأصلي)
routerAdd("GET", "/api/kemet/admin/levels/user", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id) && !O.can(e.app, e.auth.id, "stats")) lib.forbid()
  const q = String(e.request.url.query().get("q") || "").trim().slice(0, 40)
  if (!q) lib.fail("اكتب ID العضو")
  let u = null
  try { u = e.app.findRecordById("users", q) } catch (_) {}
  if (!u && /^\d+$/.test(q)) { try { u = e.app.findFirstRecordByFilter("users", "num = {:n}", { n: parseInt(q, 10) }) } catch (_) {} }
  if (!u) lib.fail("العضو مش موجود")
  const L = require(`${__hooks}/levellib.js`)
  let xp = 0, dxp = 0, day = 0
  try { const r = e.app.findRecordById("levels", u.id); xp = r.getInt("xp"); dxp = r.getInt("dxp"); day = r.getInt("day") } catch (_) {}
  const today = day === require(`${__hooks}/cairo.js`).dayNum(Date.now()) ? dxp : 0
  const lv = L.levelOf(xp)
  return e.json(200, { uid: u.id, name: u.getString("name"), xp, lv, next: L.xpFor(lv + 1), today, cap: L.cfg(e.app).dayCap })
}, $apis.requireAuth("users"))
