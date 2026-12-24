/// <reference path="../pb_data/types.d.ts" />
// 📣 إشعار من اللوحة لكل الأعضاء — للأدمن الكامل والمالك بس

// الحالة + آخر الإشعارات + عدد الجمهور
routerAdd("GET", "/api/kemet/admin/bcast", (e) => {
  const B = require(`${__hooks}/bcastlib.js`)
  B.guard(e)
  const counts = {}
  for (const k of Object.keys(B.AUDS)) counts[k] = B.count(e.app, k)
  return e.json(200, { cur: B.readCfg(e.app, "bcast"), log: B.readCfg(e.app, "bcastlog") || [], auds: B.AUDS, counts })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/bcast", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const B = require(`${__hooks}/bcastlib.js`)
  const uid = B.guard(e)
  const b = e.requestInfo().body || {}
  let q
  try { q = B.queue(e.app, uid, b) } catch (err) { lib.fail(String(err.message || err)) }
  try { require(`${__hooks}/ownerlib.js`).audit(e.app, uid, "content", "📣 إشعار لكل الأعضاء: " + q.title, q.aud, { body: q.body, url: q.url, total: q.total }) } catch (_) {}
  // أول دفعة على طول
  try { q = B.step(e.app) || q } catch (err) { console.log("bcast first step: " + err) }
  return e.json(200, { cur: q })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/bcast/stop", (e) => {
  const B = require(`${__hooks}/bcastlib.js`)
  const uid = B.guard(e)
  const q = B.stop(e.app)
  try { require(`${__hooks}/ownerlib.js`).audit(e.app, uid, "content", "📣 وقف الإشعار", "", {}) } catch (_) {}
  return e.json(200, { cur: q })
}, $apis.requireAuth("users"))

cronAdd("kemetBcast", "* * * * *", () => {
  try { require(`${__hooks}/bcastlib.js`).step($app) } catch (err) { console.log("bcast: " + err) }
})
