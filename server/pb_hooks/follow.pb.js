/// <reference path="../pb_data/types.d.ts" />
// 👥 المتابعة

// تابِع / الغي المتابعة: { to: رقم العضو } أو { party: رقم الحفلة }، و on
routerAdd("POST", "/api/kemet/follow", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تتابع")
  const b = e.requestInfo().body || {}
  let target = ""
  if (b.party) {
    try { const v = e.app.findRecordById("voice", String(b.party)); if (!v.getString("owner")) lib.fail("دي مش حفلة") } catch (err) { if (String(err).indexOf("حفلة") >= 0) throw err; lib.fail("الحفلة مش موجودة") }
    target = "v:" + String(b.party)
  } else {
    const to = String(b.to || "")
    if (!to || to === me.id) lib.fail("مينفعش تتابع نفسك")
    let u = null
    try { u = e.app.findRecordById("users", to) } catch (_) { lib.fail("العضو مش موجود") }
    target = to
    if (b.on && lib.isBlocked && lib.isBlocked(e.app, to, me.id)) lib.forbid()
  }
  let existing = null
  try { existing = e.app.findFirstRecordByFilter("follows", "a = {:a} && b = {:b}", { a: me.id, b: target }) } catch (_) {}
  if (b.on && !existing) {
    if (e.app.countRecords("follows", $dbx.hashExp({ a: me.id })) >= 2000) lib.fail("وصلت لأقصى عدد متابعات")
    const r = new Record(e.app.findCollectionByNameOrId("follows"))
    r.set("a", me.id); r.set("b", target)
    e.app.save(r)
    // إشعار للعضو إن حد تابعه (مرة واحدة لكل اتنين)
    if (!b.party) {
      try {
        const key = "fol:" + me.id + ">" + target
        if (!$app.store().get(key)) {
          $app.store().set(key, 1)
          const x = new Record(e.app.findCollectionByNameOrId("notifications"))
          x.set("owner", target); x.set("type", "follow"); x.set("from", me.id); x.set("fromName", me.getString("name"))
          x.set("text", ""); x.set("roomId", ""); x.set("roomName", ""); x.set("msgId", ""); x.set("emoji", "")
          e.app.save(x)
        }
      } catch (_) {}
    }
  } else if (!b.on && existing) {
    e.app.delete(existing)
  }
  return e.json(200, { ok: true, on: !!b.on })
}, $apis.requireAuth("users"))

// أرقام المتابعة لعضو (أو حفلة) + هل انا متابعه
routerAdd("GET", "/api/kemet/follow/stats", (e) => {
  const q = e.request.url.query()
  const u = String(q.get("u") || "")
  const party = String(q.get("party") || "")
  const target = party ? "v:" + party : u
  const me = e.auth.id
  const followers = e.app.countRecords("follows", $dbx.hashExp({ b: target }))
  const following = party ? 0 : e.app.countRecords("follows", $dbx.exp("a = {:a} AND b NOT LIKE 'v:%'", { a: u }))
  let mine = false
  try { e.app.findFirstRecordByFilter("follows", "a = {:a} && b = {:b}", { a: me, b: target }); mine = true } catch (_) {}
  return e.json(200, { followers, following, me: mine })
}, $apis.requireAuth("users"))

// القايمة: followers (اللي متابعينه) أو following (اللي هو بيتابعهم)
routerAdd("GET", "/api/kemet/follow/list", (e) => {
  const q = e.request.url.query()
  const u = String(q.get("u") || "")
  const kind = q.get("kind") === "following" ? "following" : "followers"
  const rows = arrayOf(new DynamicModel({ id: "", name: "", avatar: "", num: 0 }))
  const sql = kind === "followers"
    ? "SELECT u.id, u.name, u.avatar, u.num FROM follows f JOIN users u ON u.id = f.a WHERE f.b = {:u} ORDER BY f.created DESC LIMIT 300"
    : "SELECT u.id, u.name, u.avatar, u.num FROM follows f JOIN users u ON u.id = f.b WHERE f.a = {:u} ORDER BY f.created DESC LIMIT 300"
  e.app.db().newQuery(sql).bind({ u }).all(rows)
  return e.json(200, rows.map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, num: r.num })))
}, $apis.requireAuth("users"))

// الحفلات اللي بتابعها (علشان تظهر فوق في القايمة)
routerAdd("GET", "/api/kemet/follow/parties", (e) => {
  const rows = arrayOf(new DynamicModel({ b: "" }))
  e.app.db().newQuery("SELECT b FROM follows WHERE a = {:a} AND b LIKE 'v:%'").bind({ a: e.auth.id }).all(rows)
  return e.json(200, rows.map((r) => r.b.slice(2)))
}, $apis.requireAuth("users"))
