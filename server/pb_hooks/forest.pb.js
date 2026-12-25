/// <reference path="../pb_data/types.d.ts" />
// 🌳 مهرجان الغابة (الحسبة في forestlib.js). نقاط ترفيه مجانية معزولة في جداول ff_* — مفيش أي كوينز

// لقطة الجولة الحالية + رصيدي + آخر النتايج + الإعدادات المعلنة (والوقت من ساعة السيرفر)
routerAdd("GET", "/api/kemet/forest/state", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/forestlib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  F.gate(e.app, e.auth.id)
  try { return e.json(200, F.snapshot(e.app, e.auth.id, Date.now())) } catch (err) {
    if (err && err.status) throw err
    F.logErr(e.app, "state: " + err); lib.fail("حصلت مشكلة، جرب تاني")
  }
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/forest/predict", (e) => require(`${__hooks}/forestlib.js`).route(e, "predict"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/forest/cancel", (e) => require(`${__hooks}/forestlib.js`).route(e, "cancel"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/forest/refill", (e) => require(`${__hooks}/forestlib.js`).route(e, "refill"), $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/forest/wallet", (e) => {
  return e.json(200, require(`${__hooks}/forestlib.js`).walletOut(e.app, e.auth.id, false))
}, $apis.requireAuth("users"))
routerAdd("GET", "/api/kemet/forest/history", (e) => {
  return e.json(200, require(`${__hooks}/forestlib.js`).history(e.app, e.auth.id))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/forest/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/forestlib.js`).admin(e.app))
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/forest/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/forestlib.js`).adminSave(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// كل دقيقة: نقفل ونسوّي الجولات اللي عدّى وقتها حتى لو محدش فاتح اللعبة
cronAdd("kemetForestSettle", "* * * * *", () => {
  try { require(`${__hooks}/forestlib.js`).tick($app, Date.now()) } catch (err) { console.log("forest settle: " + err) }
})
