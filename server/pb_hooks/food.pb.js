/// <reference path="../pb_data/types.d.ts" />
// 🍲 فود رويال (الحسبة في foodlib.js). لعبة ترفيهية بنقاط مجانية بس — مفيش أي كوينز

routerAdd("GET", "/api/kemet/food/state", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/foodlib.js`)
  try {
    const out = F.state(e.app, e.auth.id, Date.now())
    out.me = F.profile(e.app, e.auth.id)
    return e.json(200, out)
  } catch (err) {
    if (err && err.status) throw err
    F.logErr(e.app, "state: " + err); lib.fail("حصلت مشكلة، جرب تاني")
  }
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/food/pick", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const F = require(`${__hooks}/foodlib.js`)
  F.gate(e.app, me.id)
  let r
  try { r = F.pick(e.app, me, e.requestInfo().body || {}, Date.now()) } catch (err) {
    if (err && err.status === 403) throw err
    if (!(err && err.status)) F.logErr(e.app, "pick: " + err)
    lib.fail(String((err && err.message) || err))
  }
  return e.json(200, r)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/food/top", (e) => {
  return e.json(200, require(`${__hooks}/foodlib.js`).top(e.app, e.auth.id, String(e.request.url.query().get("p") || "day")))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/food/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/foodlib.js`).admin(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/food/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/foodlib.js`).adminSave(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// كل دقيقة: نسحب الجولات اللي فيها اختيارات حتى لو محدش فاتح اللعبة
cronAdd("kemetFoodSettle", "* * * * *", () => {
  try { require(`${__hooks}/foodlib.js`).tick($app, Date.now()) } catch (err) { console.log("food settle: " + err) }
})
