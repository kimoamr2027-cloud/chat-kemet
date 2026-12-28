// VIP كيمت: شراء بالكوينز (٣٠ يوم) + الأدمن يدّي أو يشيل VIP
routerAdd("POST", "/api/kemet/vip/buy", (e) => {
  require(`${__hooks}/lib.js`).noGuest(e) // الزوار: مش مسموح (كانت في guests.pb.js قدام كل الطلبات)
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const V = require(`${__hooks}/viplib.js`)
  const me = e.auth
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const lv = parseInt(b.level, 10)
  if (!(lv >= 1 && lv <= V.VIP_MAX)) lib.fail("مستوى غلط")
  if (!V.openLv(e.app, lv)) lib.fail("المستوى ده لسه مش متاح")
  // 🎁 هدية لعضو تاني برقمه
  const P = require(`${__hooks}/perkslib.js`)
  const gto = P.giftTarget(e.app, lib, me, b.to)
  if (gto && me.getBool("guest")) lib.forbid("سجّل حسابك الأول")
  const to = gto || me
  const admin = lib.isAdmin(e.app, me.id)
  let out = {}
  e.app.runInTransaction((tx) => {
    let r
    try { r = tx.findRecordById("vips", to.id) } catch (_) { r = new Record(tx.findCollectionByNameOrId("vips")); r.set("id", to.id) }
    const now = Date.now()
    // 🎒 أي باقة تتشري عادي (حتى لو معاك أعلى) — كل باقة أيامها لوحدها من يوم ما اتشرت
    const own = V.owned(r)
    const worn = r.getInt("until") > now ? r.getInt("level") : 0
    if (!admin) g.addCoins(tx, me.id, -V.VIP_PRICES[lv - 1], "vip", (gto ? "هدية لـ " + to.getString("name") + ": " : "") + "VIP " + V.VIP_NAMES[lv - 1] + " (30 يوم)")
    own[String(lv)] = Math.max(now, own[String(lv)] || 0) + V.VIP_DAYS * V.DAY
    // بيلبس الجديدة لو مش لابس حاجة أو لو هي أعلى أو نفس اللي لابسها — ولو أقل بتروح «الباقات اللي معاك»
    if (!worn || lv >= worn) {
      if (worn !== lv) r.set("hiddenPieces", 0)
      r.set("level", lv); r.set("until", own[String(lv)])
    }
    r.set("owned", own); r.set("name", to.getString("name"))
    tx.save(r)
    out = { level: lv, until: r.getInt("until"), to: to.id, toName: to.getString("name") }
  })
  if (gto) P.giftNotify(e.app, me, gto, "VIP «" + V.VIP_NAMES[lv - 1] + "»", V.VIP_DAYS)
  return e.json(200, out)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/vip/grant", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const V = require(`${__hooks}/viplib.js`)
  if (!lib.isAdmin(e.app, e.auth.id)) lib.forbid("للأدمن بس")
  const b = e.requestInfo().body || {}
  const uid = String(b.uid || "")
  const lv = parseInt(b.level, 10)
  const days = parseInt(b.days || 30, 10)
  if (!(lv >= 0 && lv <= V.VIP_MAX) || !(days >= 1 && days <= 3650)) lib.fail("بيانات غلط")
  let name = ""
  try { name = e.app.findRecordById("users", uid).getString("name") } catch (_) { lib.fail("العضو مش موجود") }
  let r
  try { r = e.app.findRecordById("vips", uid) } catch (_) { r = new Record(e.app.findCollectionByNameOrId("vips")); r.set("id", uid) }
  if (r.getInt("level") !== lv || r.getInt("until") <= Date.now()) r.set("hiddenPieces", 0)
  const own = lv ? V.owned(r) : {}
  if (lv) own[String(lv)] = Date.now() + days * V.DAY
  r.set("level", lv); r.set("until", lv ? own[String(lv)] : 0); r.set("owned", own); r.set("name", name)
  e.app.save(r)
  return e.json(200, { level: lv, until: r.getInt("until") })
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/kemet/vip/pieces", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const body = e.requestInfo().body || {}
  const bit = ["badge", "seat", "round", "square", "message", "entry", "emblem", "theme"].indexOf(body.piece)
  if (bit < 0 || typeof body.enabled !== "boolean") lib.fail("اختيار غلط")
  let hiddenPieces = 0
  e.app.runInTransaction((tx) => {
    let record
    try { record = tx.findRecordById("vips", e.auth.id) } catch (_) { lib.forbid("مفيش VIP فعّال") }
    const level = record.getInt("level")
    if (level !== body.level || record.getInt("until") <= Date.now()) lib.forbid("مفيش VIP فعّال")
    const mask = 1 << bit
    const current = record.getInt("hiddenPieces")
    hiddenPieces = body.enabled ? current & ~mask : current | mask
    record.set("hiddenPieces", hiddenPieces)
    tx.save(record)
  })
  return e.json(200, { hiddenPieces })
}, $apis.requireAuth("users"))

// 👑 البس باقة من اللي معاك
routerAdd("POST", "/api/kemet/vip/wear", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const V = require(`${__hooks}/viplib.js`)
  const lv = parseInt((e.requestInfo().body || {}).level, 10)
  if (!(lv >= 1 && lv <= V.VIP_MAX)) lib.fail("مستوى غلط")
  let out = {}
  e.app.runInTransaction((tx) => {
    let r
    try { r = tx.findRecordById("vips", e.auth.id) } catch (_) { lib.fail("الباقة دي مش معاك") }
    const own = V.owned(r)
    if (!(own[String(lv)] > Date.now())) lib.fail("الباقة دي مش معاك أو خلصت")
    if (r.getInt("level") !== lv) r.set("hiddenPieces", 0)
    r.set("level", lv); r.set("until", own[String(lv)]); r.set("owned", own)
    tx.save(r)
    out = { level: lv, until: own[String(lv)], hiddenPieces: r.getInt("hiddenPieces"), owned: own }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// 🙈 اقلع الـ VIP (كل قطع الطقم تستخبى والاشتراك شغال) أو البسه تاني
routerAdd("POST", "/api/kemet/vip/hide", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const V = require(`${__hooks}/viplib.js`)
  const hidden = (e.requestInfo().body || {}).hidden === true
  let out = {}
  e.app.runInTransaction((tx) => {
    let r
    try { r = tx.findRecordById("vips", e.auth.id) } catch (_) { lib.forbid("مفيش VIP فعّال") }
    if (!(r.getInt("until") > Date.now() && r.getInt("level") > 0)) lib.forbid("مفيش VIP فعّال")
    r.set("hiddenPieces", hidden ? V.ALL_HIDDEN : 0)
    tx.save(r)
    out = { hiddenPieces: r.getInt("hiddenPieces") }
  })
  return e.json(200, out)
}, $apis.requireAuth("users"))

// كل ساعة: إشعار قبل ما الـ VIP يخلص بـ ٣ أيام، وإشعار يوم ما يخلص
cronAdd("kemetVipNotes", "7 * * * *", () => {
  const V = require(`${__hooks}/viplib.js`)
  const push = require(`${__hooks}/pushlib.js`)
  const now = Date.now()
  const soon = $app.findRecordsByFilter("vips", "until > {:now} && until <= {:soon} && level > 0", "", 500, 0, { now, soon: now + 3 * V.DAY })
  for (const r of soon) {
    if (r.getInt("warned") === r.getInt("until")) continue
    const days = Math.max(1, Math.ceil((r.getInt("until") - now) / V.DAY))
    try { push.send($app, r.id, { title: "👑 الـ VIP بتاعك هيخلص قريب", body: "فاضل " + days + " يوم على VIP " + V.VIP_NAMES[r.getInt("level") - 1] + " — جدّد علشان ماتخسرش مميزاتك", url: "#/games", tag: "vip" }) } catch (_) {}
    r.set("warned", r.getInt("until")); $app.save(r)
  }
  const gone = $app.findRecordsByFilter("vips", "until <= {:now} && until > {:old} && level > 0", "", 500, 0, { now, old: now - 2 * V.DAY })
  for (const r of gone) {
    if (r.getInt("ended") === r.getInt("until")) continue
    try { push.send($app, r.id, { title: "👑 الـ VIP بتاعك خلص", body: "تقدر تجدد VIP " + V.VIP_NAMES[r.getInt("level") - 1] + " من المحفظة في أي وقت", url: "#/games", tag: "vip" }) } catch (_) {}
    r.set("ended", r.getInt("until")); $app.save(r)
  }

})

// 🎒 كل ٥ دقايق: الباقة اللي لابسها خلصت ومعاه باقة تانية شغالة → بيلبس أعلى واحدة لوحده
cronAdd("kemetVipSwitch", "*/5 * * * *", () => {
  const V = require(`${__hooks}/viplib.js`)
  const now = Date.now()
  for (const r of $app.findRecordsByFilter("vips", "until <= {:now} && until > {:old} && level > 0", "", 500, 0, { now, old: now - 400 * V.DAY })) {
    const own = V.owned(r), b = V.best(own)
    if (!b) continue
    r.set("level", b); r.set("until", own[String(b)]); r.set("owned", own); r.set("hiddenPieces", 0)
    try { $app.save(r) } catch (_) {}
  }
})

// 👑 VIP7 وVIP8: مفتوحين للشراء ولا لأ (أي عضو يقرا، والتغيير لصاحب صلاحية «المحتوى» أو الأدمن)
routerAdd("GET", "/api/kemet/vip/extra", (e) => {
  const V = require(`${__hooks}/viplib.js`)
  return e.json(200, V.extraCfg(e.app))
}, $apis.requireAuth("users"))
routerAdd("POST", "/api/kemet/vip/extra", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const V = require(`${__hooks}/viplib.js`)
  const O = require(`${__hooks}/ownerlib.js`)
  if (!lib.isAdmin(e.app, e.auth.id) && !O.can(e.app, e.auth.id, "content")) lib.forbid("مش مسموحلك")
  const { cur, next } = V.saveExtra(e.app, e.requestInfo().body || {})
  const txt = (o) => "VIP7 " + (o.on7 ? "مفتوح" : "مقفول") + " · VIP8 " + (o.on8 ? "مفتوح" : "مقفول")
  if (txt(cur) !== txt(next)) try { O.audit(e.app, e.auth.id, "content", "👑 " + txt(cur) + " ← " + txt(next), "vipx", { previous: cur, current: next }) } catch (_) {}
  return e.json(200, next)
}, $apis.requireAuth("users"))
