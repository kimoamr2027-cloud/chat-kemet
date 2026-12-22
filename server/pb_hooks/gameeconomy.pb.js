routerAdd("GET", "/api/kemet/admin/game-economy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const owner = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !owner.isOwner(e.app, e.auth.id)) lib.forbid()
  const G = require(`${__hooks}/gameeconomylib.js`)
  const slots = require(`${__hooks}/minilib.js`).WHEEL
  return e.json(200, { settings: G.read(e.app).data, slots, report: G.report(e.app) })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/game-economy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const owner = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !owner.isOwner(e.app, e.auth.id)) lib.forbid()
  const G = require(`${__hooks}/gameeconomylib.js`)
  const settings = G.save(e.app, e.requestInfo().body)
  owner.audit(e.app, e.auth.id, "game-economy", "تعديل إعدادات مكسب وخسارة الألعاب", String(settings.revision))
  return e.json(200, settings)
}, $apis.requireAuth("users"))
