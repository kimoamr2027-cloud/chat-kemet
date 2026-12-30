/// <reference path="../pb_data/types.d.ts" />
// 🎰 ألعاب الفيشات المشتركة (فود رويال، كنوز التنين، كنز الساحر). الحسبة في chiplib.js والتعريفات في chipgames.js
// كوينز لعبة مجانية معزولة في جداول كل لعبة — مالهاش أي علاقة بكوينز الشات

routerAdd("GET", "/api/kemet/chip/{game}/state", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const F = require(`${__hooks}/chipgames.js`).get(e.request.pathValue("game"))
  if (e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  F.gate(e.app, e.auth.id)
  try { return e.json(200, F.snapshot(e.app, e.auth.id, Date.now())) } catch (err) {
    if (err && err.status) throw err
    F.logErr(e.app, "state: " + err); lib.fail("حصلت مشكلة، جرب تاني")
  }
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/chip/{game}/predict", (e) => require(`${__hooks}/chipgames.js`).get(e.request.pathValue("game")).route(e, "predict"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/chip/{game}/cancel", (e) => require(`${__hooks}/chipgames.js`).get(e.request.pathValue("game")).route(e, "cancel"), $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/chip/{game}/refill", (e) => require(`${__hooks}/chipgames.js`).get(e.request.pathValue("game")).route(e, "refill"), $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/chip/{game}/history", (e) => {
  return e.json(200, require(`${__hooks}/chipgames.js`).get(e.request.pathValue("game")).history(e.app, e.auth.id))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/chip/{game}/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/chipgames.js`).get(e.request.pathValue("game")).admin(e.app))
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/chip/{game}/admin", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  return e.json(200, require(`${__hooks}/chipgames.js`).get(e.request.pathValue("game")).adminSave(e.app, e.auth.id, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// كل دقيقة: نقفل ونسوّي الجولات اللي عدّى وقتها في كل الألعاب حتى لو محدش فاتحها
cronAdd("kemetChipSettle", "* * * * *", () => {
  const G = require(`${__hooks}/chipgames.js`)
  G.names.forEach((n) => { try { G.get(n).tick($app, Date.now()) } catch (err) { console.log("chip settle " + n + ": " + err) } })
})
