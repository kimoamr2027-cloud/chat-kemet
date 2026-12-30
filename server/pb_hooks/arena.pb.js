routerAdd("GET", "/api/kemet/arena/rank", (e) => {
  const A = require(`${__hooks}/arenalib.js`)
  const query = e.request.url.query()
  const kind = query.get("kind"), period = query.get("period")
  if (!A.kinds.includes(kind) || !["day", "week", "month", "last-month", "last-week", "yesterday"].includes(period) || (kind === "couples" && ["last-week", "yesterday"].includes(period))) {
    require(`${__hooks}/lib.js`).fail("اختار ترتيب وفترة متاحين")
  }
  return e.json(200, A.ranking(e.app, kind, period, e.auth.id))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/arena/topups", (e) => {
  const period = e.request.url.query().get("period")
  if (!["day", "week", "month"].includes(period)) require(`${__hooks}/lib.js`).fail("اختار فترة متاحة")
  return e.json(200, require(`${__hooks}/arenalib.js`).topups(e.app, period, e.auth.id))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/arena/room-event", (e) => {
  const id = e.request.url.query().get("id")
  const event = require(`${__hooks}/partylib.js`).banners(e.app).find((item) =>
    item.id === id && item.category === "room-gifts" && item.at && item.end && item.goal && Date.now() < item.until)
  if (!event) require(`${__hooks}/lib.js`).fail("الهدف مش متاح للحدث ده")
  return e.json(200, require(`${__hooks}/arenalib.js`).roomEvent(e.app, event, e.auth.id))
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/arena/prizes", (e) => {
  const P = require(`${__hooks}/arenaawardlib.js`)
  const result = P.summary(e.app)
  const O = require(`${__hooks}/ownerlib.js`)
  if (O.isOwner(e.app, e.auth.id) || require(`${__hooks}/lib.js`).isAdmin(e.app, e.auth.id)) {
    result.catalog = require(`${__hooks}/rewardslib.js`).catalog(e.app)
  }
  return e.json(200, result)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/arena/prizes", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!O.isOwner(e.app, e.auth.id) && !lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  return e.json(200, require(`${__hooks}/arenaawardlib.js`).configure(e.app, e.requestInfo().body || {}))
}, $apis.requireAuth("users"))

cronAdd("arenaWeeklyPrizes", "*/15 * * * *", () => {
  require(`${__hooks}/arenaawardlib.js`).run($app)
})
