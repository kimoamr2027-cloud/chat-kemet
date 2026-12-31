/// <reference path="../pb_data/types.d.ts" />
// 🛍 المتجر (الجزء التاني): شراء أي حاجة لنفسك أو هدية لعضو تاني، والتشغيل من الحقيبة
// + 🧧 ظروف العيدية في الغرف الصوتية

// ===== شراء (لنفسك أو هدية): { kind: entry|wave|theme|frame, id, to?: رقم العضو أو الـ id بتاعه } =====
routerAdd("POST", "/api/kemet/item/buy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const kind = String(b.kind || "")
  const K = P.KINDS[kind]
  if (!K) lib.fail("نوع غلط")
  const id = String(b.id || "")
  const offer = P.itemOffer(e.app, kind, id, lib.isAdmin(e.app, me.id)) // السعر من السيرفر بس
  if (!offer || !(offer.price > 0)) lib.fail("الحاجة دي مش متاحة دلوقتي")
  if (offer.celeb && !lib.isAdmin(e.app, me.id)) lib.fail("دخلات المشاهير بتتعمل مخصوص لكل مشهور — كلّم الإدارة 👑")
  // 🎁 هدية: لعضو تاني (برقمه)
  let to = me
  const toRaw = String(b.to == null ? "" : b.to).trim()
  if (toRaw) {
    if (require(`${__hooks}/ownerlib.js`).isOn(e.app, "giftsOff")) lib.fail("الهدايا متوقفة مؤقتاً — جرّب كمان شوية")
    try {
      to = /^[0-9]{1,9}$/.test(toRaw) ? e.app.findFirstRecordByFilter("users", "num = {:n}", { n: parseInt(toRaw, 10) }) : e.app.findRecordById("users", toRaw)
    } catch (_) { lib.fail("مفيش عضو بالرقم ده") }
    if (to.id === me.id) lib.fail("دي هدية — اختار عضو تاني (أو اشتريها لنفسك)")
    if (to.getBool("guest")) lib.fail("العضو ده لسه زائر — لازم يسجّل الأول علشان ياخد هدايا")
  }
  const gift = to.id !== me.id
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    const r = P.rec(tx, to.id)
    const now = Date.now()
    const own = lib.readJSON(r, K[1]) || {}
    const from = own[id] > now ? own[id] : now
    if (!admin) g.addCoins(tx, me.id, -offer.price, kind, (gift ? "هدية لـ " + to.getString("name") + ": " : "") + K[2] + " " + offer.name + " (" + offer.days + " يوم)")
    own[id] = from + offer.days * P.DAY
    for (const k in own) if (own[k] <= now) delete own[k]
    r.set(K[1], own)
    // لنفسك: بتشتغل على طول — هدية: بتشتغل لوحدها لو هو مش لابس حاجة من النوع ده
    const cur = r.getString(K[0])
    if (!gift || !cur || !(own[cur] > now)) r.set(K[0], id)
    tx.save(r)
    out = { kind, id, until: own[id], to: to.id, toName: to.getString("name") }
  })
  if (gift) {
    try {
      const n = new Record(e.app.findCollectionByNameOrId("notifications"))
      n.set("owner", to.id); n.set("type", "sgift"); n.set("from", me.id); n.set("fromName", me.getString("name"))
      n.set("text", "هاداك " + K[2] + " «" + offer.name + "» لمدة " + offer.days + " يوم 🎁 — هتلاقيها في حقيبتك")
      n.set("roomId", ""); n.set("roomName", ""); n.set("msgId", ""); n.set("emoji", "🎁"); n.set("read", false); n.set("at", new DateTime())
      e.app.save(n)
      require(`${__hooks}/pushlib.js`).send(e.app, to.id, { title: "🎁 " + me.getString("name") + " بعتلك هدية", body: K[2] + " «" + offer.name + "» — هتلاقيها في حقيبتك", url: "#/me", tag: "sgift_" + me.id })
    } catch (_) {}
  }
  return e.json(200, out)
}, $apis.requireAuth("users"))

// ===== 🎙🏛 ترتيب وإخفاء الموجات والخلفيات في المتجر =====
routerAdd("GET", "/api/kemet/shopcat", (e) => {
  return e.json(200, require(`${__hooks}/perkslib.js`).shopCat(e.app))
}, $apis.requireAuth("users"))

// للأدمن: الترتيب + عدد اللي معاهم كل حاجة دلوقتي
routerAdd("GET", "/api/kemet/admin/shopcat", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  if (!require(`${__hooks}/ownerlib.js`).can(e.app, e.auth.id, "content")) lib.forbid()
  const owners = {}
  for (const k in P.CAT_KINDS) {
    owners[k] = {}
    const col = k === "wave" ? "waves" : "themes"
    const rows = arrayOf(new DynamicModel({ k: "", n: 0 }))
    try {
      e.app.db().newQuery("SELECT j.key AS k, COUNT(*) AS n FROM perks p, json_each(CASE WHEN json_valid(p." + col + ") THEN p." + col + " ELSE '{}' END) j WHERE CAST(j.value AS INTEGER) > {:now} GROUP BY j.key").bind({ now: Date.now() }).all(rows)
    } catch (err) { console.log("shopcat owners: " + err) }
    for (const r of rows) owners[k][r.k] = r.n
  }
  return e.json(200, { cat: P.shopCat(e.app), owners })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/admin/shopcat", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!O.can(e.app, e.auth.id, "content")) lib.forbid()
  const b = e.requestInfo().body || {}
  const data = {}
  for (const k in P.CAT_KINDS) {
    const ids = Object.keys(P.CAT_KINDS[k])
    const c = b[k] || {}
    const uniq = (a) => (Array.isArray(a) ? a : []).map(String).filter((x, i, arr) => ids.indexOf(x) >= 0 && arr.indexOf(x) === i)
    data[k] = { hidden: uniq(c.hidden), order: uniq(c.order) }
  }
  let rec = null
  try { rec = e.app.findRecordById("config", "shopcat") } catch (_) {}
  if (!rec) { rec = new Record(e.app.findCollectionByNameOrId("config")); rec.set("id", "shopcat") }
  rec.set("data", data)
  e.app.save(rec)
  O.audit(e.app, e.auth.id, "content", "🎙 ترتيب الموجات والخلفيات", "", data)
  return e.json(200, { cat: P.shopCat(e.app) })
}, $apis.requireAuth("users"))

// ===== 🎒 شغّل حاجة من الحقيبة (أو وقّفها: id فاضي) =====
routerAdd("POST", "/api/kemet/item/wear", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  const b = e.requestInfo().body || {}
  const K = P.KINDS[String(b.kind || "")]
  if (!K) lib.fail("نوع غلط")
  const id = String(b.id || "")
  e.app.runInTransaction((tx) => {
    const r = P.rec(tx, me.id)
    const own = lib.readJSON(r, K[1]) || {}
    if (id && !(own[id] > Date.now())) lib.fail("دي مش معاك أو خلصت")
    r.set(K[0], id)
    tx.save(r)
  })
  return e.json(200, { id })
}, $apis.requireAuth("users"))

// ===== 🧧 العيدية: ترمي ظرف في الغرفة، وأول N يدوسوا ياخدوا نصيب عشوائي (كوينز حظ) =====
routerAdd("POST", "/api/kemet/envelope/drop", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const E = require(`${__hooks}/envlib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const room = String(b.room || "")
  try { e.app.findRecordById("voice", room) } catch (_) { lib.fail("الغرفة مش موجودة") }
  const total = parseInt(b.total, 10), n = parseInt(b.n, 10)
  if (E.TOTALS.indexOf(total) < 0) lib.fail("اختار مبلغ الظرف")
  if (E.COUNTS.indexOf(n) < 0) lib.fail("اختار عدد اللي هياخدوا")
  if (E.openIn(e.app, room) >= E.MAX_OPEN) lib.fail("فيه ظروف كتير مفتوحة في الغرفة — استنى لما تخلص")
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    if (!admin) g.addCoins(tx, me.id, -total, "envelope", "💌 ظرف عيدية في الغرفة (" + n + " نصيب)")
    const r = new Record(tx.findCollectionByNameOrId("envelopes"))
    r.set("room", room); r.set("from", me.id); r.set("fromName", me.getString("name").slice(0, 40))
    r.set("total", total); r.set("n", n); r.set("left", n); r.set("pool", E.split(total, n)); r.set("got", [])
    r.set("expires", Date.now() + E.LIFE); r.set("done", false)
    tx.save(r)
    out = { id: r.id }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/envelope/grab", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const L = require(`${__hooks}/lucklib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تاخد من العيدية")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const id = String((e.requestInfo().body || {}).id || "")
  let out = {}
  e.app.runInTransaction((tx) => {
    let r
    try { r = tx.findRecordById("envelopes", id) } catch (_) { lib.fail("الظرف ده مش موجود") }
    const got = lib.readJSON(r, "got") || []
    const mine = got.find((x) => x.uid === me.id)
    if (mine) { out = { amt: mine.amt, again: true, got }; return }
    if (r.getString("from") === me.id) lib.fail("ده ظرفك انت 😄 سيبه للناس")
    if (r.getBool("done") || r.getInt("expires") < Date.now()) lib.fail("الظرف خلص 💌")
    const pool = lib.readJSON(r, "pool") || []
    if (!pool.length) lib.fail("الظرف خلص 💌")
    const amt = pool.pop()
    got.push({ uid: me.id, name: me.getString("name").slice(0, 30), amt })
    r.set("pool", pool); r.set("got", got); r.set("left", pool.length)
    if (!pool.length) r.set("done", true)
    tx.save(r)
    L.win(tx, me.id, amt) // كوينز حظ (مقفولة: للألعاب والهدايا)
    out = { amt, got }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// الظروف اللي خلص وقتها: الباقي بيرجع لصاحبها
cronAdd("kemetEnvelopes", "* * * * *", () => {
  require(`${__hooks}/envlib.js`).sweep($app)
})
