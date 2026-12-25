/// <reference path="../pb_data/types.d.ts" />
// 🎲 إعدادات ملك النرد: الأعضاء بيقروها، والأدمن الكامل أو المالك بس اللي يعدّلها

routerAdd("GET", "/api/kemet/dice/cfg", (e) => e.json(200, require(`${__hooks}/dicecfg.js`).pub(e.app)), $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/admin/dice", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const full = lib.isAdmin(e.app, e.auth.id) || O.isOwner(e.app, e.auth.id)
  if (!full && !O.can(e.app, e.auth.id, "gamesView")) lib.forbid()
  const D = require(`${__hooks}/dicecfg.js`)
  return e.json(200, { cfg: D.cfg(e.app), def: D.DEF(), hard: D.HARD, chip: D.CHIP, changes: D.changes(e.app), edit: full })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/dice", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.isOwner(e.app, e.auth.id)) lib.forbid()
  const b = e.requestInfo().body || {}
  const D = require(`${__hooks}/dicecfg.js`)
  return e.json(200, { cfg: D.save(e.app, e.auth, b, b.restore === true) })
}, $apis.requireAuth("users"))
