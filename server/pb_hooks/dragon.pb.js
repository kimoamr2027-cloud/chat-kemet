/// <reference path="../pb_data/types.d.ts" />
// لعبة «dragon» (الحسبة في dragonlib.js ← pick8lib.js). ترفيهية بنقاط مجانية بس — مفيش أي كوينز

routerAdd("GET", "/api/kemet/dragon/state", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const G = require(`${__hooks}/dragonlib.js`)
  try {
    const out = G.state(e.app, e.auth.id, Date.now())
    out.me = G.profile(e.app, e.auth.id)
    return e.json(200, out)
  } catch (err) {
    if (err && err.status) throw err
    G.logErr(e.app, "state: " + err); lib.fail("حصلت مشكلة، جرب تاني")
  }
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/dragon/pick", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const G = require(`${__hooks}/dragonlib.js`)
  const body = e.requestInfo().body || {}
  const room = String(body.room || "")
  if (room && !require(`${__hooks}/pick8lib.js`).ROOM_RE.test(room)) lib.fail("غرفة مش صحيحة")
  G.gate(e.app, me.id, room)
  let r
  try { r = G.pick(e.app, me, body, Date.now()) } catch (err) {
    if (err && err.status === 403) throw err
    if (!(err && err.status)) G.logErr(e.app, "pick: " + err)
    lib.fail(String((err && err.message) || err))
  }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/dragon/top", (e) => {
  return e.json(200, require(`${__hooks}/dragonlib.js`).top(e.app, e.auth.id, String(e.request.url.query().get("p") || "day")))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/dragon/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/dragonlib.js`).admin(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/dragon/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/dragonlib.js`).adminSave(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// كل دقيقة: نسحب الجولات اللي فيها اختيارات حتى لو محدش فاتح اللعبة
cronAdd("kemet_dragon_settle", "* * * * *", () => {
  try { require(`${__hooks}/dragonlib.js`).tick($app, Date.now()) } catch (err) { console.log("dragon settle: " + err) }
})
