/// <reference path="../pb_data/types.d.ts" />
// 🏹 GOLDEN ARCHER (الحسبة في archerlib.js و archersim.js). مفيش أي كوينز أو رهان هنا

routerAdd("GET", "/api/kemet/archer/me", (e) => {
  const A = require(`${__hooks}/archerlib.js`)
  const set = A.settings(e.app)
  return e.json(200, Object.assign(A.profile(e.app, e.auth.id), { modes: set.modes, duration: set.duration, now: Date.now() }))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/archer/start", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const A = require(`${__hooks}/archerlib.js`)
  A.gate(e.app, e.auth.id)
  let r
  try { r = A.start(e.app, e.auth, e.requestInfo().body) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/archer/finish", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  const A = require(`${__hooks}/archerlib.js`)
  let r
  try { r = A.finish(e.app, e.auth, e.requestInfo().body) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/archer/top", (e) => {
  const A = require(`${__hooks}/archerlib.js`)
  return e.json(200, A.top(e.app, e.auth.id, e.request.url.query().get("p") === "week" ? "week" : "all"))
}, $apis.requireAuth("users"))

// التحدي الحالي في الغرفة (والتحديثات اللحظية بتيجي من realtime على config/archch_<room>)
routerAdd("GET", "/api/kemet/archer/ch", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const A = require(`${__hooks}/archerlib.js`)
  const room = String(e.request.url.query().get("room") || "")
  if (!A.ROOM_RE.test(room)) lib.fail("الغرفة مش صح")
  let ch = null
  e.app.runInTransaction((tx) => { ch = A.chFresh(tx, room, true) })
  return e.json(200, { ch: A.chPublic(ch, Date.now()), now: Date.now() })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/archer/ch", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const A = require(`${__hooks}/archerlib.js`)
  const b = e.requestInfo().body || {}
  if (b.action === "create" || b.action === "join") A.gate(e.app, e.auth.id)
  let ch
  try { ch = A.chAction(e.app, e.auth, b) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, { ch: A.chPublic(ch, Date.now()), now: Date.now() })
}, $apis.requireAuth("users"))

// إعدادات اللعبة من لوحة مركز الألعاب
routerAdd("GET", "/api/kemet/archer/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/archerlib.js`).admin(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/archer/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  const A = require(`${__hooks}/archerlib.js`)
  const b = e.requestInfo().body || {}
  if (b.cancel) {
    let ch
    try { ch = A.chAction(e.app, e.auth, { action: "cancel", room: b.cancel }) } catch (err) { lib.fail(String(err.message || err)) }
    return e.json(200, { ok: true, ch: A.chPublic(ch, Date.now()) })
  }
  return e.json(200, { set: A.saveSettings(e.app, e.auth.id, b.set) })
}, $apis.requireAuth("users"))
