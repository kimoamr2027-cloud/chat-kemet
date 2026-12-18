/// <reference path="../pb_data/types.d.ts" />
// ⭐ المشاهير: القايمة (لأي عضو) + الأدمن يضيف ويشيل برقم العضو

routerAdd("GET", "/api/kemet/stars", (e) => {
  const CL = require(`${__hooks}/celeblib.js`)
  const ids = CL.list(e.app)
  const out = []
  for (const id of ids) {
    try { const u = e.app.findRecordById("users", id); out.push({ uid: id, name: u.getString("name"), num: u.getInt("num"), avatar: u.getString("avatar") }) } catch (_) {}
  }
  // واللي فاتحين لايف دلوقتي مشاهير برضه
  const live = arrayOf(new DynamicModel({ host: "" }))
  e.app.db().newQuery("SELECT DISTINCT host FROM lives WHERE status = 'live'").all(live)
  return e.json(200, { list: out, live: live.map((r) => r.host) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/stars", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const CL = require(`${__hooks}/celeblib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "stars")) lib.forbid()
  const b = e.requestInfo().body || {}
  let u = null
  if (b.uid) { try { u = e.app.findRecordById("users", String(b.uid)) } catch (_) {} }
  else { const n = parseInt(b.num, 10); if (n > 0) { try { u = e.app.findFirstRecordByFilter("users", "num = {:n}", { n }) } catch (_) {} } }
  if (!u) lib.fail("مفيش عضو بالرقم ده")
  let ids = CL.list(e.app).filter((x) => x !== u.id)
  if (b.on) ids = [u.id, ...ids]
  CL.save(e.app, ids)
  return e.json(200, { ok: true, uid: u.id, name: u.getString("name") })
}, $apis.requireAuth("users"))
