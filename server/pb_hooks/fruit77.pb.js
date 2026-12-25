/// <reference path="../pb_data/types.d.ts" />
// 🍉 فروت 77 (الحسبة في fruit77lib.js). كوينز ترفيه مجانية معزولة في جداول f7_* — مالهاش علاقة بمحفظة الشات

// لقطة الجولة الحالية + رصيدي + اختياراتي + اختيارات الجولة اللي فاتت (لـ «كرر») + آخر النتايج + الإعدادات المعلنة
routerAdd("GET", "/api/kemet/f77/state", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/fruit77lib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  F.gate(e.app, e.auth.id)
  try { return e.json(200, F.snapshot(e.app, e.auth.id, Date.now())) } catch (err) {
    if (err && err.status) throw err
    F.logErr(e.app, "state: " + err); lib.fail("حصلت مشكلة، جرب تاني")
  }
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/f77/submit", (e) => require(`${__hooks}/fruit77lib.js`).route(e, "submit"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/f77/repeat", (e) => require(`${__hooks}/fruit77lib.js`).route(e, "repeat"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/f77/cancel", (e) => require(`${__hooks}/fruit77lib.js`).route(e, "cancel"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/f77/refill", (e) => require(`${__hooks}/fruit77lib.js`).route(e, "refill"), $apis.requireAuth("users"))
routerAdd("GET", "/api/kemet/f77/history", (e) => {
  return e.json(200, require(`${__hooks}/fruit77lib.js`).history(e.app, e.auth.id))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/f77/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/fruit77lib.js`).admin(e.app))
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/f77/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/fruit77lib.js`).adminSave(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// كل دقيقة: نقفل ونسوّي الجولات اللي عدّى وقتها حتى لو محدش فاتح اللعبة
cronAdd("kemetFruit77Settle", "* * * * *", () => {
  try { require(`${__hooks}/fruit77lib.js`).tick($app, Date.now()) } catch (err) { console.log("f77 settle: " + err) }
})
