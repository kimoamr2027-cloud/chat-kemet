/// <reference path="../pb_data/types.d.ts" />
// 👥 إدارة الأعضاء من لوحة الأدمن: بحث + ملف العضو في مكان واحد + حظر وتنظيف الاسم والصورة والنبذة والغلاف
// مفيش أي تعديل أو عرض للكوينز هنا (ده في مركز المالك بس). كل حركة بتتسجل في سجل التدقيق

routerAdd("GET", "/api/kemet/admin/members", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const acc = require(`${__hooks}/memberslib.js`).access(e)
  if (!acc.view) lib.forbid()
  const app = e.app
  const q = String(e.request.url.query().get("q") || "").trim().slice(0, 40)
  if (!q) {
    // آخر الأعضاء اللي اتبلغ عنهم (علشان تبدأ منهم)
    const rows = arrayOf(new DynamicModel({ uid: "", n: 0 }))
    app.db().newQuery("SELECT reported AS uid, COUNT(*) AS n FROM reports WHERE reported != '' AND created >= {:t} GROUP BY reported ORDER BY n DESC LIMIT 15")
      .bind({ t: new Date(Date.now() - 7 * 86400000).toISOString().replace("T", " ") }).all(rows)
    const list = []
    for (const r of rows) { try { const u = app.findRecordById("users", r.uid); list.push({ uid: u.id, name: u.getString("name"), num: u.getInt("num"), reports: r.n }) } catch (_) {} }
    return e.json(200, { list, edit: acc.edit, reported: true })
  }
  let list = []
  if (/^[0-9]+$/.test(q)) list = app.findRecordsByFilter("users", "num = {:n}", "", 5, 0, { n: parseInt(q, 10) })
  if (!list.length) { try { list = [app.findRecordById("users", q)] } catch (_) {} }
  if (!list.length) list = app.findRecordsByFilter("users", "name ~ {:q}", "-created", 20, 0, { q })
  return e.json(200, { list: list.map((u) => ({ uid: u.id, name: u.getString("name"), num: u.getInt("num"), guest: u.getBool("guest") })), edit: acc.edit })
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/admin/members/one", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const acc = require(`${__hooks}/memberslib.js`).access(e)
  if (!acc.view) lib.forbid()
  const app = e.app
  const uid = String(e.request.url.query().get("uid") || "")
  let u
  try { u = app.findRecordById("users", uid) } catch (_) { lib.fail("العضو مش موجود") }
  const O = require(`${__hooks}/ownerlib.js`)
  const c = (coll, where) => { try { return app.countRecords(coll, $dbx.exp(where, { u: uid })) } catch (_) { return 0 } }
  let ban = null
  try { const b = app.findRecordById("bans", uid); ban = { reason: b.getString("reason"), created: b.getString("created") } } catch (_) {}
  let lv = 1, xp = 0
  try { xp = app.findRecordById("levels", uid).getInt("xp"); lv = require(`${__hooks}/levellib.js`).levelOf(xp) } catch (_) {}
  let vip = 0
  try { vip = require(`${__hooks}/viplib.js`).level(app, uid) } catch (_) {}
  let pk = null
  try { pk = require(`${__hooks}/pkcfg.js`).rank(app, uid) } catch (_) {}
  let seen = null
  try { const p = app.findRecordById("presence", uid); seen = { at: p.getString("at"), room: p.getString("room") } } catch (_) {}
  if (seen && seen.room) { try { seen.roomName = app.findRecordById("rooms", seen.room).getString("name") } catch (_) {} }
  const rooms = app.findRecordsByFilter("rooms", "owner = {:u}", "-created", 10, 0, { u: uid }).map((r) => ({ id: r.id, name: r.getString("name") }))
  const reports = app.findRecordsByFilter("reports", "reported = {:u}", "-created", 8, 0, { u: uid }).map((r) => ({ reason: r.getString("reason"), created: r.getString("created") }))
  const audit = app.findRecordsByFilter("audit", "target = {:t}", "-created", 10, 0, { t: "ID " + u.getInt("num") })
    .map((r) => ({ by: r.getString("actorName"), action: r.getString("action"), created: r.getString("created") }))
  const avatar = u.getString("avatar")
  return e.json(200, {
    uid, name: u.getString("name"), num: u.getInt("num"), guest: u.getBool("guest"), created: u.getString("created"),
    bio: u.getString("bio"), gender: u.getString("gender"), city: u.getString("city"),
    avatar: avatar.length < 100000 ? avatar : "", hasAvatar: !!avatar, hasCover: !!(u.getString("cover") || u.getString("coverVideo")),
    admin: lib.isAdmin(app, uid), owner: O.isOwner(app, uid),
    lv, xp, vip, pk, seen, rooms, ban,
    giftsSent: c("gifts", "[[from]] = {:u}"), giftsGot: c("gifts", "[[to]] = {:u}"),
    reportsN: c("reports", "reported = {:u}"), reports, audit, edit: acc.edit,
  })
}, $apis.requireAuth("users"))

// حركات: ban / unban / name / avatar / bio / cover
routerAdd("POST", "/api/kemet/admin/members/act", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  const acc = require(`${__hooks}/memberslib.js`).access(e)
  if (!acc.edit) lib.forbid()
  const app = e.app
  const b = e.requestInfo().body || {}
  const action = String(b.action || "")
  const reason = String(b.reason || "").trim().slice(0, 200)
  let u
  try { u = app.findRecordById("users", String(b.uid || "")) } catch (_) { lib.fail("العضو مش موجود") }
  if (u.id === e.auth.id) lib.fail("مينفعش تعمل كده في حسابك")
  if (lib.isAdmin(app, u.id) || O.isOwner(app, u.id)) lib.fail("مينفعش تعمل كده مع الأدمن أو المالك")
  const name = u.getString("name"), tag = "ID " + u.getInt("num")
  let text = ""
  if (action === "ban") {
    if (!reason) lib.fail("اكتب سبب الحظر")
    let exists = false
    try { app.findRecordById("bans", u.id); exists = true } catch (_) {}
    if (exists) lib.fail("محظور أصلاً")
    const r = new Record(app.findCollectionByNameOrId("bans"))
    r.set("id", u.id); r.set("name", name.slice(0, 30)); r.set("reason", reason); r.set("by", e.auth.id)
    app.save(r)
    text = "حظر " + name
  } else if (action === "unban") {
    try { app.delete(app.findRecordById("bans", u.id)) } catch (_) { lib.fail("مش محظور") }
    text = "فك حظر " + name
  } else if (action === "name") {
    u.set("name", ("عضو " + u.getInt("num")).slice(0, 30)); app.save(u)
    text = "تغيير اسم مش مناسب: " + name
  } else if (action === "avatar") {
    if (!u.getString("avatar")) lib.fail("مفيش صورة")
    u.set("avatar", ""); app.save(u)
    text = "شيل صورة " + name
  } else if (action === "bio") {
    if (!u.getString("bio")) lib.fail("مفيش نبذة")
    u.set("bio", ""); app.save(u)
    text = "مسح نبذة " + name
  } else if (action === "cover") {
    if (!u.getString("cover") && !u.getString("coverVideo")) lib.fail("مفيش غلاف")
    u.set("cover", ""); u.set("coverVideo", ""); app.save(u)
    text = "شيل غلاف " + name
  } else lib.fail("حركة غلط")
  O.audit(app, e.auth.id, "member", text, tag, { reason, action })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// 🚩 قفل كل البلاغات على عضو بعد ما اتعامل معاها: البلاغات بتتشال، واللي اتعمل بيتسجل في سجل التدقيق (ويظهر في ملف العضو)
routerAdd("POST", "/api/kemet/admin/reports/close", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!O.can(e.app, e.auth.id, "reports")) lib.forbid()
  const app = e.app
  const b = e.requestInfo().body || {}
  const uid = String(b.uid || "")
  const note = String(b.note || "").trim().slice(0, 200)
  if (!note) lib.fail("اكتب عملت إيه")
  const list = app.findRecordsByFilter("reports", "reported = {:u}", "-created", 500, 0, { u: uid })
  if (!list.length) lib.fail("مفيش بلاغات على العضو ده")
  let num = 0, name = list[0].getString("reportedName")
  try { const u = app.findRecordById("users", uid); num = u.getInt("num"); name = u.getString("name") } catch (_) {}
  const reasons = list.slice(0, 10).map((r) => r.getString("reason"))
  app.runInTransaction((tx) => { for (const r of list) tx.delete(tx.findRecordById("reports", r.id)) })
  O.audit(app, e.auth.id, "report", "قفل " + list.length + " بلاغ على " + name + ": " + note, num ? "ID " + num : uid, { n: list.length, reasons, note })
  return e.json(200, { n: list.length })
}, $apis.requireAuth("users"))
