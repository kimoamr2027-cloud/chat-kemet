/// <reference path="../pb_data/types.d.ts" />
// 📊 مكسب وخسارة ألعاب الحظ (الحسبة في luckeconomylib.js)
routerAdd("GET", "/api/kemet/admin/luck-economy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  const L = require(`${__hooks}/luckeconomylib.js`)
  return e.json(200, { settings: L.read(e.app).data, meta: L.meta(e.app), report: L.report(e.app), history: L.history(e.app), happy: L.happyPublic(e.app), alerts: L.alerts(e.app), compare: L.happyCompare(e.app) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/luck-economy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "games")) lib.forbid()
  const L = require(`${__hooks}/luckeconomylib.js`)
  let d
  try { d = L.save(e.app, e.requestInfo().body, e.auth) } catch (err) { lib.fail(String(err.message || err)) }
  return e.json(200, d)
}, $apis.requireAuth("users"))

// ⏰ للأعضاء: ساعة الحظ شغالة دلوقتي؟
routerAdd("GET", "/api/kemet/luck/happy", (e) => {
  return e.json(200, require(`${__hooks}/luckeconomylib.js`).happyPublic(e.app))
}, $apis.requireAuth("users"))

