/// <reference path="../pb_data/types.d.ts" />
// 🎮 مركز ألعاب كيمت (الحسبة في gamecenterlib.js)

// العضو: الألعاب الشغالة بس. الأدمن: الكل (علشان يعاين قبل ما يشغّل)
routerAdd("GET", "/api/kemet/gamecenter", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GC = require(`${__hooks}/gamecenterlib.js`)
  const admin = lib.isAdmin(e.app, e.auth.id)
  const c = GC.cfg(e.app)
  const games = {}
  for (const id in c.games) {
    const g = GC.gameCfg(c, id)
    if (g.on || admin) games[id] = g
  }
  return e.json(200, { admin, games })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/gamecenter/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GC = require(`${__hooks}/gamecenterlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  const c = GC.cfg(e.app)
  return e.json(200, { games: c.games, log: c.log, stats: GC.stats(e.app), errors: GC.errors(e.app).slice(0, 30) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/gamecenter/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GC = require(`${__hooks}/gamecenterlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  let c
  try { c = GC.set(e.app, e.auth.id, e.auth.getString("name"), e.requestInfo().body || {}) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, { games: c.games, log: c.log })
}, $apis.requireAuth("users"))

// الواجهة بتبعت أخطاء اللعبة هنا (من غير أي بيانات شخصية)
routerAdd("POST", "/api/kemet/gamecenter/err", (e) => {
  try { require(`${__hooks}/gamecenterlib.js`).addError(e.app, e.auth.id, e.requestInfo().body || {}) } catch (_) {}
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
