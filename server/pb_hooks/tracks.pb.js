/// <reference path="../pb_data/types.d.ts" />
// 💰✨ إعدادات مستوى الثروة والسحر (لوحة الإدارة ← تاب «⭐ مستويات الثروة والسحر»)

// للكل: الأرقام الحالية (علشان البروفايل يعرض كام باقي للمستوى الجاي)
routerAdd("GET", "/api/kemet/level-tracks/curve", (e) => {
  const T = require(`${__hooks}/trackslib.js`)
  return e.json(200, T.pub(T.cfg(e.app)))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/admin/level-tracks", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const T = require(`${__hooks}/trackslib.js`)
  const edit = lib.isAdmin(e.app, e.auth.id) || O.isOwner(e.app, e.auth.id)
  if (!edit && !O.can(e.app, e.auth.id, "stats")) lib.forbid()
  const c = T.cfg(e.app)
  // كام كوينز إجمالي علشان يوصل أول كل شريحة (للعرض)
  const totals = (k) => Array.from({ length: T.BANDS + 1 }, (_, b) => T.xpFor(c, k, b === 0 ? 1 : Math.min(T.MAX, b * 10)))
  return e.json(200, { cfg: c, edit, def: T.defaultBands(), totals: { wealth: totals("wealth"), charm: totals("charm") } })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/level-tracks", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const T = require(`${__hooks}/trackslib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  const b = e.requestInfo().body || {}
  const next = T.save(e.app, b)
  try { O.audit(e.app, e.auth.id, "levels", b.reset ? "رجّع أرقام مستوى الثروة والسحر للأصل" : "عدّل أرقام مستوى الثروة والسحر", next.wealthFrom === "gifts" ? "الثروة من الهدايا" : "الثروة من كل الصرف") } catch (_) {}
  return e.json(200, { cfg: next })
}, $apis.requireAuth("users"))
