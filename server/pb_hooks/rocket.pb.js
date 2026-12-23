/// <reference path="../pb_data/types.d.ts" />
// 🚀 صاروخ المجرة (الحسبة في rocketlib.js). لعبة ترفيهية: نقاط مجانية بس، مفيش أي كوينز

// حالة الجولة (غرفة أو لوحدك) + نقاطي
routerAdd("GET", "/api/kemet/rocket/state", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const K = require(`${__hooks}/rocketlib.js`)
  const room = String(e.request.url.query().get("room") || "")
  try {
    const out = K.state(e.app, e.auth.id, room)
    out.me = K.profile(e.app, e.auth.id)
    return e.json(200, out)
  } catch (err) {
    if (err && err.status) throw err
    K.logErr(e.app, "state: " + err); lib.fail("حصلت مشكلة، جرب تاني")
  }
}, $apis.requireAuth("users"))

// مشاركة / عودة آمنة / انسحاب
routerAdd("POST", "/api/kemet/rocket/act", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const K = require(`${__hooks}/rocketlib.js`)
  const b = e.requestInfo().body || {}
  if (b.action === "join") K.gate(e.app, me.id)
  let r
  try { r = K.act(e.app, me, b) } catch (err) {
    if (err && err.status === 403) throw err
    const m = String((err && err.message) || err)
    if (!(err && err.status)) K.logErr(e.app, "act " + b.action + ": " + m)
    lib.fail(m)
  }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/rocket/top", (e) => {
  const p = String(e.request.url.query().get("p") || "day")
  return e.json(200, require(`${__hooks}/rocketlib.js`).top(e.app, e.auth.id, p))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/rocket/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/rocketlib.js`).admin(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/rocket/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/rocketlib.js`).adminSave(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

cronAdd("kemetRocketTick", "* * * * *", () => {
  try { require(`${__hooks}/rocketlib.js`).cleanup($app) } catch (err) { console.log("rocket tick: " + err) }
})
