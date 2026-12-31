/// <reference path="../pb_data/types.d.ts" />
// 💞 هدايا الكابلز: من المتجر للي انت مرتبط بيه (خاتم)، وجوه الغرفة الصوتية لأي حد، والفيديو بيشتغل عند الاتنين بصورهم وأساميهم

// ابعت هدية: { id, room? }
routerAdd("POST", "/api/kemet/cgift/send", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  if (require(`${__hooks}/ownerlib.js`).isOn(e.app, "giftsOff")) lib.fail("الهدايا متوقفة مؤقتاً — جرّب كمان شوية")
  const body = e.requestInfo().body || {}
  const id = String(body.id || "")
  // من جوه غرفة صوتية: بتشتغل قدام كل اللي في الغرفة
  const room = String(body.room || "")
  if (room) { try { e.app.findRecordById("voice", room) } catch (_) { lib.fail("الغرفة مش موجودة") } }
  const gift = Object.prototype.hasOwnProperty.call(P.CGIFTS, id) ? P.CGIFTS[id] : null // السعر من السيرفر بس
  if (!gift) lib.fail("الهدية دي مش موجودة")
  // جوه الغرفة: لأي حد في الغرفة (الفيديو بصورة الباعت واللي اتبعتتله) — برّه الغرفة: للي انت مرتبط بيه بس
  const want = room ? String(body.to || "") : ""
  let to
  if (want) {
    if (want === me.id) lib.fail("اختار حد غيرك تبعتله")
    try { to = e.app.findRecordById("users", want) } catch (_) { lib.fail("العضو مش موجود") }
    if (lib.appBanned(e.app, to.id)) lib.fail("العضو ده محظور")
  } else {
    const pid = P.partnerOf(e.app, me.id)
    if (!pid) lib.fail(room ? "اختار حد من الغرفة تبعتله" : "لازم تكون مرتبط بحد الأول 💍 — هدايا الكابلز بتتبعت للي انت مرتبط بيه")
    try { to = e.app.findRecordById("users", pid) } catch (_) { lib.fail("مش لاقيين اللي انت مرتبط بيه") }
  }
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    if (!admin) g.addCoins(tx, me.id, -gift.price, "cgift", "💞 هدية كابلز لـ " + to.getString("name") + ": " + gift.name)
    const r = new Record(tx.findCollectionByNameOrId("cgifts"))
    r.set("gift", id); r.set("from", me.id); r.set("fromName", me.getString("name").slice(0, 40))
    r.set("to", to.id); r.set("toName", to.getString("name").slice(0, 40)); r.set("price", gift.price); r.set("seen", false); r.set("room", room)
    tx.save(r)
    out = { id: r.id, gift: id, to: to.id }
  })
  try {
    const n = new Record(e.app.findCollectionByNameOrId("notifications"))
    n.set("owner", to.id); n.set("type", "cgift"); n.set("from", me.id); n.set("fromName", me.getString("name"))
    n.set("text", "«" + gift.name + "» 💞 — افتحها وشوفها بصوركم" + (room ? " (في الغرفة الصوتية)" : ""))
    n.set("roomId", ""); n.set("roomName", ""); n.set("msgId", out.id); n.set("emoji", "💞"); n.set("read", false); n.set("at", new DateTime())
    e.app.save(n)
    require(`${__hooks}/pushlib.js`).send(e.app, to.id, { title: "💞 " + me.getString("name") + " بعتلك هدية", body: "«" + gift.name + "» — افتح كيمت وشوفها بصوركم", url: "#/me", tag: "cgift_" + out.id })
  } catch (_) {}
  return e.json(200, out)
}, $apis.requireAuth("users"))

// اتفرّجت عليها (علشان ماتشتغلش تاني لوحدها)
routerAdd("POST", "/api/kemet/cgift/seen", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const id = String((e.requestInfo().body || {}).id || "")
  let r
  try { r = e.app.findRecordById("cgifts", id) } catch (_) { lib.fail("مش موجودة") }
  if (r.getString("to") !== e.auth.id) lib.forbid("دي مش ليك")
  r.set("seen", true)
  e.app.save(r)
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// 💞 حائط هدايا الكابلز في البروفيل: كل هدية جاتله ومين بعتها وكام مرة
routerAdd("GET", "/api/kemet/cgift/wall", (e) => {
  const uid = String(e.request.url.query().get("uid") || "")
  const rows = arrayOf(new DynamicModel({ gift: "", uid: "", name: "", n: 0, last: "" }))
  e.app.db().newQuery("SELECT gift, [[from]] AS uid, MAX(fromName) AS name, COUNT(*) AS n, MAX(created) AS last FROM cgifts WHERE [[to]] = {:u} GROUP BY gift, [[from]] ORDER BY last DESC LIMIT 200").bind({ u: uid }).all(rows)
  return e.json(200, rows.map((r) => ({ gift: r.gift, uid: r.uid, name: r.name, n: r.n })))
}, $apis.requireAuth("users"))
