routerAdd("GET", "/api/kemet/live/fans", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const uid = e.auth.id
  const host = String(e.request.url.query().get("host") || "")
  if (lib.appBanned(e.app, uid)) lib.forbid("حسابك محظور")
  try { e.app.findRecordById("users", host) } catch (_) { lib.fail("المضيف مش موجود") }
  if (lib.settingsOf(e.app, host).blocked[uid] || lib.settingsOf(e.app, uid).blocked[host]) lib.forbid("النادي مش متاح ليك")

  let member = null
  try { member = e.app.findFirstRecordByFilter("live_fan_members", "host = {:h} && member = {:u}", { h: host, u: uid }) } catch (_) {}
  const rows = arrayOf(new DynamicModel({ name: "", points: 0 }))
  // Only public gifts contribute. Anonymous gift data stays anonymous.
  e.app.db().newQuery(
    "SELECT u.name AS name, COALESCE(SUM(g.price), 0) AS points " +
    "FROM live_fan_members m JOIN users u ON u.id = m.member " +
    "LEFT JOIN gifts g ON g.[[to]] = m.host AND g.[[from]] = m.member AND g.kind = 'live' AND g.created >= m.joinedAt " +
    "WHERE m.host = {:h} AND m.active = 1 GROUP BY m.id ORDER BY points DESC, m.joinedAt ASC, m.id ASC LIMIT 20"
  ).bind({ h: host }).all(rows)
  const count = e.app.countRecords("live_fan_members", $dbx.hashExp({ host, active: true }))
  return e.json(200, { joined: !!member && member.getBool("active"), count, leaders: rows })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/live/fans", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const uid = e.auth.id
  const body = e.requestInfo().body || {}
  const host = String(body.host || "")
  const join = body.join
  if (typeof join !== "boolean" || host === uid) lib.fail("طلب النادي غير صالح")
  if (lib.appBanned(e.app, uid)) lib.forbid("حسابك محظور")
  if (join && e.auth.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  try { e.app.findRecordById("users", host) } catch (_) { lib.fail("المضيف مش موجود") }
  if (join && (lib.settingsOf(e.app, host).blocked[uid] || lib.settingsOf(e.app, uid).blocked[host])) lib.forbid("النادي مش متاح ليك")

  e.app.runInTransaction((tx) => {
    let member
    try { member = tx.findFirstRecordByFilter("live_fan_members", "host = {:h} && member = {:u}", { h: host, u: uid }) } catch (_) {}
    if (!member) {
      if (!join) return
      member = new Record(tx.findCollectionByNameOrId("live_fan_members"))
      member.set("host", host)
      member.set("member", uid)
      member.set("joinedAt", new Date().toISOString().replace("T", " "))
    }
    if (member.getBool("active") !== join) {
      member.set("active", join)
      tx.save(member)
    }
  })
  return e.json(200, { joined: join })
}, $apis.requireAuth("users"))
