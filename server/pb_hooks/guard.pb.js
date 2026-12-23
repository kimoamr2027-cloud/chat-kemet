/// <reference path="../pb_data/types.d.ts" />
// 🛡 Kemet Guard — لوحة الإدارة (صلاحية «الكلمات الممنوعة» من مركز القيادة، أو الأدمن)
routerAdd("GET", "/api/kemet/guard", (e) => {
  require(`${__hooks}/guardlib.js`).adminAuth(e)
  return e.json(200, require(`${__hooks}/guardlib.js`).overview(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/guard/cfg", (e) => {
  const uid = require(`${__hooks}/guardlib.js`).adminAuth(e)
  return e.json(200, { cfg: require(`${__hooks}/guardlib.js`).saveCfg(e.app, uid, e.requestInfo().body || {}) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/guard/restore", (e) => {
  const uid = require(`${__hooks}/guardlib.js`).adminAuth(e)
  return e.json(200, { cfg: require(`${__hooks}/guardlib.js`).restore(e.app, uid, (e.requestInfo().body || {}).at) })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/guard/words", (e) => {
  require(`${__hooks}/guardlib.js`).adminAuth(e)
  const q = e.requestInfo().query || {}
  return e.json(200, require(`${__hooks}/guardlib.js`).listWords(e.app, { kind: q.kind, q: q.q, cat: q.cat, page: q.page }))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/guard/words", (e) => {
  const uid = require(`${__hooks}/guardlib.js`).adminAuth(e)
  return e.json(200, require(`${__hooks}/guardlib.js`).addWords(e.app, uid, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/guard/word", (e) => {
  const uid = require(`${__hooks}/guardlib.js`).adminAuth(e)
  const b = e.requestInfo().body || {}
  const g = require(`${__hooks}/guardlib.js`)
  if (b.del) { g.delWord(e.app, uid, String(b.id || "")); return e.json(200, { ok: true }) }
  return e.json(200, g.editWord(e.app, uid, String(b.id || ""), b))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/guard/test", (e) => {
  require(`${__hooks}/guardlib.js`).adminAuth(e)
  const b = e.requestInfo().body || {}
  const text = String(b.text || "").slice(0, 1000)
  return e.json(200, require(`${__hooks}/guardlib.js`).test(e.app, text, String(b.area || "room")))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/guard/logs", (e) => {
  require(`${__hooks}/guardlib.js`).adminAuth(e)
  const q = e.requestInfo().query || {}
  return e.json(200, require(`${__hooks}/guardlib.js`).logs(e.app, { area: q.area, uid: q.uid, act: q.act, page: q.page }))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/guard/user", (e) => {
  const uid = require(`${__hooks}/guardlib.js`).adminAuth(e)
  const b = e.requestInfo().body || {}
  return e.json(200, require(`${__hooks}/guardlib.js`).userOp(e.app, uid, String(b.uid || ""), String(b.op || "")))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/guard/export", (e) => {
  require(`${__hooks}/guardlib.js`).adminAuth(e)
  return e.json(200, require(`${__hooks}/guardlib.js`).exportAll(e.app))
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/guard/import", (e) => {
  const uid = require(`${__hooks}/guardlib.js`).adminAuth(e)
  return e.json(200, require(`${__hooks}/guardlib.js`).importAll(e.app, uid, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

// العضو بيشوف حالته هو بس (مكتوم/موقوف لحد إمتى)
routerAdd("GET", "/api/kemet/guard/me", (e) => {
  const s = require(`${__hooks}/guardlib.js`).stateOf(e.app, e.auth.id)
  return e.json(200, { muted: s.muted, suspended: s.suspended, warns: s.warns })
}, $apis.requireAuth("users"))
