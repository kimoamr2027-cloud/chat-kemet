/// <reference path="../pb_data/types.d.ts" />
// 🎮 مركز ألعاب كيمت (الحسبة في gamecenterlib.js)

// العضو: الألعاب الشغالة بس. الأدمن: الكل (علشان يعاين قبل ما يشغّل)
routerAdd("GET", "/api/kemet/gamecenter", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GC = require(`${__hooks}/gamecenterlib.js`)
  // الأدمن الكامل والمالك، أو حد من الفريق المالك إداله صلاحية «مركز الألعاب»
  const admin = require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")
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
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  const c = GC.cfg(e.app)
  return e.json(200, { games: c.games, log: c.log, stats: GC.stats(e.app), errors: GC.errors(e.app).slice(0, 30) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/gamecenter/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GC = require(`${__hooks}/gamecenterlib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  let c
  const body = e.requestInfo().body || {}
  try { c = GC.set(e.app, e.auth.id, e.auth.getString("name"), body) } catch (err) { lib.fail(String(err.message || err)) }
  // بيتسجل في سجل التدقيق بتاع مركز القيادة
  require(`${__hooks}/ownerlib.js`).audit(e.app, e.auth.id, "games", "تعديل لعبة في مركز الألعاب", String(body.id || ""), (c.log[0] && c.log[0].id === body.id) ? { diff: c.log[0].diff } : {})
  return e.json(200, { games: c.games, log: c.log })
}, $apis.requireAuth("users"))

// الواجهة بتبعت أخطاء اللعبة هنا (من غير أي بيانات شخصية)
routerAdd("POST", "/api/kemet/gamecenter/err", (e) => {
  try { require(`${__hooks}/gamecenterlib.js`).addError(e.app, e.auth.id, e.requestInfo().body || {}) } catch (_) {}
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))
