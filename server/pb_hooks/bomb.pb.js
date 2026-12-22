/// <reference path="../pb_data/types.d.ts" />
// 💣 CRAZY BOMB (الحسبة في bomblib.js و bombsim.js). مفيش أي كوينز أو رهان هنا

routerAdd("GET", "/api/kemet/bomb/me", (e) => {
  const I = require(`${__hooks}/bomblib.js`)
  const set = I.settings(e.app)
  return e.json(200, Object.assign(I.profile(e.app, e.auth.id), { modes: set.modes, set, now: Date.now() }))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/bomb/solo/start", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const I = require(`${__hooks}/bomblib.js`)
  I.gate(e.app, e.auth.id)
  let r
  try { r = I.soloStart(e.app, e.auth, e.requestInfo().body) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/bomb/solo/finish", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  const I = require(`${__hooks}/bomblib.js`)
  let r
  try { r = I.soloFinish(e.app, e.auth, e.requestInfo().body) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/bomb/top", (e) => {
  const I = require(`${__hooks}/bomblib.js`)
  return e.json(200, I.top(e.app, e.auth.id, e.request.url.query().get("p") === "week" ? "week" : "all"))
}, $apis.requireAuth("users"))

// اللوبي الحالي في الغرفة + اللي على المايك (للدعوات). التحديثات اللحظية من realtime على config/bomblb_<room>
routerAdd("GET", "/api/kemet/bomb/lobby", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const I = require(`${__hooks}/bomblib.js`)
  const room = String(e.request.url.query().get("room") || "")
  if (!I.ROOM_RE.test(room)) lib.fail("الغرفة مش صح")
  return e.json(200, { lb: I.lbFresh(e.app, room), members: I.roomMembers(e.app, room), now: Date.now() })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/bomb/lobby", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const I = require(`${__hooks}/bomblib.js`)
  const b = e.requestInfo().body || {}
  if (b.action === "create" || b.action === "join" || b.action === "start" || b.action === "rematch") I.gate(e.app, e.auth.id)
  let r
  try { r = I.lbAction(e.app, e.auth, b) } catch (err) {
    if (err && err.status === 403) throw err
    lib.fail(String(err.message || err))
  }
  return e.json(200, { lb: r, now: Date.now() })
}, $apis.requireAuth("users"))

// الماتش الأونلاين: كل لاعب بيبعت اتجاهه ~١٠ مرات في الثانية، والسيرفر بيرجّع الحالة (المتفرج بيبعت من غير اتجاه)
routerAdd("POST", "/api/kemet/bomb/in", (e) => {
  const I = require(`${__hooks}/bomblib.js`)
  return e.json(200, I.input(e.app, e.auth.id, e.requestInfo().body, Date.now()))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/bomb/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/bomblib.js`).admin(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/bomb/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  const I = require(`${__hooks}/bomblib.js`)
  const b = e.requestInfo().body || {}
  if (b.cancel) { I.cancelRoom(e.app, String(b.cancel)); return e.json(200, { ok: true }) }
  return e.json(200, { set: I.saveSettings(e.app, e.auth.id, b.set) })
}, $apis.requireAuth("users"))

// تنضيف الماتشات اللي خلصت أو اتسابت من الذاكرة
cronAdd("kemetBombClean", "*/2 * * * *", () => {
  try { require(`${__hooks}/bomblib.js`).cleanup($app) } catch (err) { console.log("bomb cleanup: " + err) }
})
