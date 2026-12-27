/// <reference path="../pb_data/types.d.ts" />
// 🎉 حفلة المسرح (الحسبة في stagelib.js): جولات جماعية بالكوينز الحقيقية

routerAdd("GET", "/api/kemet/stage/state", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const S = require(`${__hooks}/stagelib.js`)
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  S.gate(e.app, e.auth.id)
  try { return e.json(200, S.snapshot(e.app, e.auth.id, Date.now())) } catch (err) {
    if (err && err.status) throw err
    S.logErr(e.app, "state: " + err); lib.fail("حصلت مشكلة، جرب تاني")
  }
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/stage/bet", (e) => require(`${__hooks}/stagelib.js`).route(e, "bet"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/stage/cancel", (e) => require(`${__hooks}/stagelib.js`).route(e, "cancel"), $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/stage/history", (e) => {
  return e.json(200, require(`${__hooks}/stagelib.js`).history(e.app, e.auth.id))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/stage/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/stagelib.js`).admin(e.app))
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/stage/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/stagelib.js`).adminSave(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// كل دقيقة: نقفل ونصرف الجولات اللي عدّى وقتها حتى لو محدش فاتح اللعبة
cronAdd("kemetStageSettle", "* * * * *", () => {
  try { require(`${__hooks}/stagelib.js`).tick($app, Date.now()) } catch (err) { console.log("stage settle: " + err) }
})
