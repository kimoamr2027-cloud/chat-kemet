routerAdd("POST", "/api/fixture/age-mora", (e) => {
  const id = String(e.requestInfo().body.id || "")
  const deadline = require(`${__hooks}/minilib.js`).MORA_WINDOW_MS
  const created = new Date(Date.now() - deadline - 1000).toISOString().replace("T", " ")
  e.app.db().newQuery("UPDATE moras SET created = {:created} WHERE id = {:id}").bind({ id, created }).execute()
  return e.json(200, {ok: true})
}, $apis.requireSuperuserAuth())
