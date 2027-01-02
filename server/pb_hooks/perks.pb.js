/// <reference path="../pb_data/types.d.ts" />
// فقاعات الرسايل (٣٠ يوم بالكوينز) والارتباط بالخواتم

// ===== شراء فقاعة =====
routerAdd("POST", "/api/kemet/bubble/buy", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const style = String(b.style || "")
  const price = P.BUBBLES[style]
  if (!price) lib.fail("شكل غلط")
  // 🎁 هدية لعضو تاني برقمه
  const gto = P.giftTarget(e.app, lib, me, b.to)
  if (gto && me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  const to = gto || me
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    const r = P.rec(tx, to.id)
    const now = Date.now()
    // نفس الشكل: بيتجدّد ٣٠ يوم زيادة. شكل تاني: بيبدأ ٣٠ يوم من النهارده
    const same = r.getString("bubble") === style && r.getInt("bubbleUntil") > now
    const from = same ? r.getInt("bubbleUntil") : now
    if (!admin) g.addCoins(tx, me.id, -price, "bubble", (gto ? "هدية لـ " + to.getString("name") + ": " : "") + "فقاعة " + P.BUBBLE_NAMES[style] + " (30 يوم)")
    r.set("bubble", style); r.set("bubbleUntil", from + P.BUBBLE_DAYS * P.DAY)
    tx.save(r)
    out = { bubble: style, until: r.getInt("bubbleUntil"), to: to.id, toName: to.getString("name") }
  })
  if (gto) P.giftNotify(e.app, me, gto, "فقاعة «" + P.BUBBLE_NAMES[style] + "»", P.BUBBLE_DAYS)
  return e.json(200, out)
}, $apis.requireAuth("users"))

// ===== طلب ارتباط =====
routerAdd("POST", "/api/kemet/ring/propose", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  const b = e.requestInfo().body || {}
  const to = String(b.to || "")
  const ring = parseInt(b.ring, 10)
  if (!(ring >= 1 && ring <= 3)) lib.fail("خاتم غلط")
  const rel = String(b.rel || "couple")
  if (P.RELS.indexOf(rel) < 0) lib.fail("نوع العلاقة غلط")
  if (!to || to === me.id) lib.fail("اختار حد")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  let toName = ""
  try { toName = e.app.findRecordById("users", to).getString("name") } catch (_) { lib.fail("العضو مش موجود") }
  if (lib.settingsOf(e.app, to).blocked[me.id]) lib.forbid("مينفعش تبعتله")
  const admin = lib.isAdmin(e.app, me.id)
  const price = P.RINGS[ring - 1]
  let id = ""
  e.app.runInTransaction((tx) => {
    if (P.partnerOf(tx, me.id)) lib.fail("انت مرتبط بالفعل")
    if (P.partnerOf(tx, to)) lib.fail(toName + " مرتبط بالفعل")
    const mine = tx.findRecordsByFilter("proposals", "asker = {:u} && status = 'pending'", "", 1, 0, { u: me.id })
    if (mine.length) lib.fail("عندك طلب لسه مستني رد — ألغيه الأول")
    if (!admin) g.addCoins(tx, me.id, -price, "ring", P.RING_NAMES[ring - 1] + " لـ " + toName)
    const r = new Record(tx.findCollectionByNameOrId("proposals"))
    r.set("asker", me.id); r.set("askerName", me.getString("name")); r.set("target", to); r.set("targetName", toName)
    r.set("ring", ring); r.set("rel", rel); r.set("paid", admin ? 0 : price); r.set("status", "pending")
    tx.save(r)
    id = r.id
  })
  try { require(`${__hooks}/pushlib.js`).send(e.app, to, { title: "💍 طلب ارتباط", body: me.getString("name") + " عايز يرتبط بيك ب" + P.RING_NAMES[ring - 1] + (rel === "couple" ? "" : " (" + P.REL_NAMES[rel] + ")"), url: "#/u/" + me.id, tag: "ring" }) } catch (_) {}
  return e.json(200, { ok: true, id })
}, $apis.requireAuth("users"))

// ===== الرد على الطلب (موافقة أو رفض) =====
routerAdd("POST", "/api/kemet/ring/answer", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  const b = e.requestInfo().body || {}
  const ok = !!b.ok
  let asker = "", askerName = "", ring = 0, rel = "", taken = false
  e.app.runInTransaction((tx) => {
    let p
    try { p = tx.findRecordById("proposals", String(b.id || "")) } catch (_) { lib.fail("الطلب مش موجود") }
    if (p.getString("target") !== me.id) lib.forbid()
    if (p.getString("status") !== "pending") lib.fail("الطلب ده خلص")
    asker = p.getString("asker"); askerName = p.getString("askerName"); ring = p.getInt("ring"); rel = p.getString("rel") || "couple"
    const refund = (x, why) => {
      if (x.getInt("paid") > 0) g.addCoins(tx, x.getString("asker"), x.getInt("paid"), "ring-back", why)
      x.set("status", "no"); tx.save(x)
    }
    if (!ok) { refund(p, "رجوع " + P.RING_NAMES[ring - 1] + " (" + me.getString("name") + " رفض)"); return }
    if (P.partnerOf(tx, me.id)) lib.fail("انت مرتبط بالفعل")
    if (P.partnerOf(tx, asker)) { refund(p, "رجوع " + P.RING_NAMES[ring - 1]); taken = true; return }
    const now = Date.now()
    const a = P.rec(tx, asker), m = P.rec(tx, me.id)
    a.set("partner", me.id); a.set("partnerName", me.getString("name")); a.set("ring", ring); a.set("rel", rel); a.set("since", now)
    m.set("partner", asker); m.set("partnerName", askerName); m.set("ring", ring); m.set("rel", rel); m.set("since", now)
    tx.save(a); tx.save(m)
    p.set("status", "ok"); tx.save(p)
    // أي طلبات تانية مستنية للاتنين بتتلغى وفلوسها ترجع
    const others = tx.findRecordsByFilter("proposals", "status = 'pending' && (asker = {:a} || asker = {:b} || target = {:a} || target = {:b})", "", 50, 0, { a: asker, b: me.id })
    for (const x of others) refund(x, "رجوع " + P.RING_NAMES[x.getInt("ring") - 1] + " (الطلب اتلغى)")
    // الدهب والألماظ: إعلان لكل الناس
    if (ring >= 2) {
      const ev = new Record(tx.findCollectionByNameOrId("events"))
      ev.set("kind", rel === "couple" ? "couple" : "couple:" + rel); ev.set("a", asker); ev.set("aName", askerName); ev.set("b", me.id); ev.set("bName", me.getString("name")); ev.set("ring", ring)
      tx.save(ev)
    }
  })
  if (taken) lib.fail(askerName + " ارتبط بحد تاني")
  try {
    require(`${__hooks}/pushlib.js`).send(e.app, asker, ok
      ? { title: "💞 مبروك!", body: me.getString("name") + (rel && rel !== "couple" ? " وافق — بقيتوا " + P.REL_NAMES[rel] : " وافق على الارتباط"), url: "#/u/" + me.id, tag: "ring" }
      : { title: "💍 طلب الارتباط", body: me.getString("name") + " رفض الطلب، والكوينز رجعتلك", url: "#/games", tag: "ring" })
  } catch (_) {}
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// ===== إلغاء طلبي =====
routerAdd("POST", "/api/kemet/ring/cancel", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  e.app.runInTransaction((tx) => {
    let p
    try { p = tx.findRecordById("proposals", String((e.requestInfo().body || {}).id || "")) } catch (_) { lib.fail("الطلب مش موجود") }
    if (p.getString("asker") !== me.id) lib.forbid()
    if (p.getString("status") !== "pending") lib.fail("الطلب ده خلص")
    if (p.getInt("paid") > 0) g.addCoins(tx, me.id, p.getInt("paid"), "ring-back", "رجوع " + P.RING_NAMES[p.getInt("ring") - 1] + " (لغيت الطلب)")
    p.set("status", "cancel"); tx.save(p)
  })
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// ===== فك الارتباط =====
routerAdd("POST", "/api/kemet/ring/break", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  let other = ""
  e.app.runInTransaction((tx) => {
    other = P.partnerOf(tx, me.id)
    if (!other) lib.fail("انت مش مرتبط")
    for (const uid of [me.id, other]) {
      const r = P.rec(tx, uid)
      if (uid === other && r.getString("partner") !== me.id) continue
      r.set("partner", ""); r.set("partnerName", ""); r.set("ring", 0); r.set("rel", ""); r.set("since", 0)
      tx.save(r)
    }
  })
  try { require(`${__hooks}/pushlib.js`).send(e.app, other, { title: "💔 الارتباط اتفك", body: me.getString("name") + " فك الارتباط", url: "#/profile", tag: "ring" }) } catch (_) {}
  return e.json(200, { ok: true })
}, $apis.requireAuth("users"))

// كل ساعة: الطلبات اللي عدّى عليها يومين من غير رد بتتلغى والكوينز بترجع، والإعلانات القديمة بتتمسح
cronAdd("kemetRings", "23 * * * *", () => {
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const old = new Date(Date.now() - P.PROPOSAL_MS).toISOString().replace("T", " ")
  const list = $app.findRecordsByFilter("proposals", "status = 'pending' && created < {:old}", "", 200, 0, { old })
  for (const p of list) {
    try {
      $app.runInTransaction((tx) => {
        const x = tx.findRecordById("proposals", p.id)
        if (x.getString("status") !== "pending") return
        if (x.getInt("paid") > 0) g.addCoins(tx, x.getString("asker"), x.getInt("paid"), "ring-back", "رجوع " + P.RING_NAMES[x.getInt("ring") - 1] + " (محدش رد)")
        x.set("status", "expired"); tx.save(x)
      })
    } catch (_) {}
  }
  const evOld = new Date(Date.now() - 7 * P.DAY).toISOString().replace("T", " ")
  for (const ev of $app.findRecordsByFilter("events", "created < {:o}", "", 200, 0, { o: evOld })) { try { $app.delete(ev) } catch (_) {} }
})

// ===== لون الاسم ليوم واحد (٢٠٠ كوين) =====
routerAdd("POST", "/api/kemet/color/buy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.app.findRecordById("users", e.auth.id)
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const color = String((e.requestInfo().body || {}).color || "")
  if (!P.COLORS[color]) lib.fail("لون غلط")
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    const r = P.rec(tx, me.id)
    const now = Date.now()
    const same = r.getString("color") === color && r.getInt("colorUntil") > now
    if (!admin) g.addCoins(tx, me.id, -P.COLOR_PRICE, "color", "🎨 لون الاسم (يوم)")
    r.set("color", color); r.set("colorUntil", (same ? r.getInt("colorUntil") : now) + P.DAY)
    tx.save(r)
    out = { color, until: r.getInt("colorUntil") }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// ===== 🖼 إطارات الصور: شراء (٣٠ يوم، ولو عندك نفس الإطار بيتجدّد) =====
routerAdd("POST", "/api/kemet/frame/buy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const id = String((e.requestInfo().body || {}).id || "")
  const offer = P.frameOffer(e.app, id) // السعر من السيرفر بس (مش من المتصفح)
  if (!offer) lib.fail("إطار غلط أو مش متاح دلوقتي")
  const price = offer.price
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    const r = P.rec(tx, me.id)
    const now = Date.now()
    const own = lib.readJSON(r, "frames") || {}
    const from = own[id] > now ? own[id] : now
    if (!admin) g.addCoins(tx, me.id, -price, "frame", "إطار " + offer.name + " (" + offer.days + " يوم)")
    own[id] = from + offer.days * P.DAY
    // بنمسح اللي خلص
    for (const k in own) if (own[k] <= now) delete own[k]
    r.set("frames", own); r.set("frame", id)
    tx.save(r)
    out = { frame: id, until: own[id] }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// ===== 🎒 البس إطار من الحقيبة (أو اقلعه: id فاضي) =====
routerAdd("POST", "/api/kemet/frame/wear", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  const id = String((e.requestInfo().body || {}).id || "")
  e.app.runInTransaction((tx) => {
    const r = P.rec(tx, me.id)
    const own = lib.readJSON(r, "frames") || {}
    if (id && !(own[id] > Date.now())) lib.fail("الإطار ده مش معاك أو خلص")
    r.set("frame", id)
    tx.save(r)
  })
  return e.json(200, { frame: id })
}, $apis.requireAuth("users"))

// ===== 👑 كتالوج أساطير كيمت: الأسعار والندرة (للكل) — وتعديلها (للأدمن بس) =====
routerAdd("GET", "/api/kemet/framecat", (e) => {
  return e.json(200, require(`${__hooks}/perkslib.js`).frameCat(e.app))
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/framecat", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  if (!lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  const b = e.requestInfo().body || {}
  const RAR = ["rare", "epic", "legendary", "mythic", "imperial"]
  const out = { rarity: {}, frames: {} }
  for (const k of RAR) { const v = parseInt((b.rarity || {})[k], 10); if (v > 0 && v <= 10000000) out.rarity[k] = v }
  for (const id in b.frames || {}) {
    if (!/^lg-[a-z0-9-]{2,30}$/.test(id)) continue
    const f = b.frames[id] || {}
    out.frames[id] = {
      rarity: RAR.indexOf(f.rarity) >= 0 ? f.rarity : "rare",
      price: parseInt(f.price, 10) > 0 ? Math.min(10000000, parseInt(f.price, 10)) : 0,
      days: Math.max(1, Math.min(365, parseInt(f.days, 10) || 30)),
      enabled: !!f.enabled,
    }
    if (f.name) out.frames[id].name = String(f.name).slice(0, 40)
  }
  let rec = null
  try { rec = e.app.findRecordById("config", "framecat") } catch (_) {}
  if (!rec) { rec = new Record(e.app.findCollectionByNameOrId("config")); rec.set("id", "framecat") }
  rec.set("data", out)
  e.app.save(rec)
  return e.json(200, P.frameCat(e.app))
}, $apis.requireAuth("users"))

// ===== 🎙️ مقاس صورة العضو على المايك (اختيار الأدمن من اللوحة) — a: ٥ في الصف صورة كبيرة، b: ٥ في الصف صورة أصغر، c: ٤ في الصف =====
// بيتحفظ في config «seatsize» (مفيش تغيير في الجداول)
routerAdd("GET", "/api/kemet/seatsize", (e) => {
  let v = "c"
  try { v = JSON.parse(e.app.findRecordById("config", "seatsize").getString("data") || "{}").size || "c" } catch (_) {}
  return e.json(200, { size: ["a", "b", "c"].indexOf(v) >= 0 ? v : "c" })
})
routerAdd("POST", "/api/kemet/seatsize", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.isAdmin(e.app, e.auth.id)) lib.forbid()
  const v = String((e.requestInfo().body || {}).size || "")
  if (["a", "b", "c"].indexOf(v) < 0) lib.fail("اختيار غلط")
  let rec = null
  try { rec = e.app.findRecordById("config", "seatsize") } catch (_) {}
  if (!rec) { rec = new Record(e.app.findCollectionByNameOrId("config")); rec.set("id", "seatsize") }
  rec.set("data", { size: v })
  e.app.save(rec)
  return e.json(200, { size: v })
}, $apis.requireAuth("users"))

// ===== 🎬 الدخلات: شراء (٣٠ يوم، ولو عندك نفس الدخلة بتتجدّد) =====
routerAdd("POST", "/api/kemet/entry/buy", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const id = String((e.requestInfo().body || {}).id || "")
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    let offer = Object.prototype.hasOwnProperty.call(P.ENTRIES, id) ? P.ENTRIES[id] : null
    let catalogEntry
    if (/^pe-[a-z0-9]{15}$/.test(id)) {
      try { catalogEntry = tx.findRecordById("public_entries", id.slice(3)) } catch (_) {}
      if (catalogEntry?.getString("status") === "published") {
        offer = { price: catalogEntry.getInt("price"), days: catalogEntry.getInt("days"), name: catalogEntry.getString("name") }
      }
    }
    if (!offer) lib.fail("دخلة غلط أو مش متاحة دلوقتي")
    if (offer.celeb && !admin) lib.fail("دخلات المشاهير بتتعمل مخصوص لكل مشهور — كلّم الإدارة 👑")
    if (catalogEntry && !catalogEntry.getBool("acquired")) {
      catalogEntry.set("acquired", true)
      tx.save(catalogEntry)
    }
    const r = P.rec(tx, me.id)
    const now = Date.now()
    const own = lib.readJSON(r, "entries") || {}
    const from = own[id] > now ? own[id] : now
    if (!admin) g.addCoins(tx, me.id, -offer.price, "entry", "دخلة " + offer.name + " (" + offer.days + " يوم)")
    own[id] = from + offer.days * P.DAY
    for (const k in own) if (own[k] <= now) delete own[k]
    r.set("entries", own); r.set("entry", id)
    tx.save(r)
    out = { entry: id, until: own[id] }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// ===== 🎒 شغّل دخلة من الحقيبة (أو وقّفها: id فاضي) =====
routerAdd("POST", "/api/kemet/entry/wear", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const P = require(`${__hooks}/perkslib.js`)
  const me = e.auth
  const id = String((e.requestInfo().body || {}).id || "")
  e.app.runInTransaction((tx) => {
    const r = P.rec(tx, me.id)
    const own = lib.readJSON(r, "entries") || {}
    if (id && !(own[id] > Date.now())) lib.fail("الدخلة دي مش معاك أو خلصت")
    r.set("entry", id)
    tx.save(r)
  })
  return e.json(200, { entry: id })
}, $apis.requireAuth("users"))
