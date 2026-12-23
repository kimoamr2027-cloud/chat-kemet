/// <reference path="../pb_data/types.d.ts" />
// 🕵️ مين الجاسوس؟ (الحسبة في spylib.js). لعبة مجانية: مفيش أي كوينز أو رهان

// بياناتي + اللوبي الحالي + دوري السري أنا بس (لو أنا لاعب في ماتش شغال)
routerAdd("GET", "/api/kemet/spy/me", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const I = require(`${__hooks}/spylib.js`)
  const room = String(e.request.url.query().get("room") || "")
  const c = I.conf(e.app)
  const out = { me: I.profile(e.app, e.auth.id), set: c.set, now: Date.now() }
  if (e.request.url.query().get("q") === "1") out.qs = I.questions(c.d)
  if (room) {
    if (!I.ROOM_RE.test(room)) lib.fail("الغرفة مش صح")
    out.lb = I.lbLive(e.app, room)
    out.mine = I.mine(e.app, out.lb, e.auth.id)
    if (out.lb) out.members = I.roomMembers(e.app, room) // اللي على المايك (للدعوات وعلامة المايك)
  }
  return e.json(200, out)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/spy/lobby", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (lib.appBanned(e.app, e.auth.id)) lib.forbid("حسابك محظور")
  const I = require(`${__hooks}/spylib.js`)
  const b = e.requestInfo().body || {}
  if (b.action === "create" || b.action === "join" || b.action === "start" || b.action === "rematch") I.gate(e.app, e.auth.id)
  let lb
  try { lb = I.lbAction(e.app, e.auth, b) } catch (err) {
    if (err && err.status === 403) throw err
    lib.fail(String(err.message || err))
  }
  return e.json(200, { lb, mine: I.mine(e.app, lb, e.auth.id), now: Date.now() })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/spy/top", (e) => {
  const I = require(`${__hooks}/spylib.js`)
  return e.json(200, I.top(e.app, e.auth.id, e.request.url.query().get("p") === "week" ? "week" : "all"))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/spy/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/spylib.js`).admin(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/spy/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  const I = require(`${__hooks}/spylib.js`)
  const b = e.requestInfo().body || {}
  if (b.cancel) { I.cancelRoom(e.app, String(b.cancel)); return e.json(200, I.admin(e.app)) }
  let r
  try { r = I.adminSave(e.app, e.auth.id, b) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, r)
}, $apis.requireAuth("users"))

// كل دقيقة: المراحل اللي وقتها خلص بتتقدّم حتى لو محدش فاتح اللعبة
cronAdd("kemetSpyTick", "* * * * *", () => {
  try { require(`${__hooks}/spylib.js`).cleanup($app) } catch (err) { console.log("spy cleanup: " + err) }
})
