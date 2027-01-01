// 💎 سياسة الأرباح — المرحلة الرابعة: نصيب صاحب الروم + تحويل الأرباح لكوينز + رواتب المشرفين + وكيل الشحن
// بيتحمّل بـ require جوه كل handler. كله بيشتغل بس لو نظام الأرباح شغال (P.on) والإعداد مش "off"
// - نصيب صاحب الروم: earnings kind "room" (محجوز زي الهدية)
// - التحويل: earnings kind "convert" (سالب) + كوينز (بتتحسب مدفوعة لأنها جاية من أرباح هدايا مدفوعة)
// - الرواتب: earnings kind "salary" — المالك بيصرفها للشهر اللي فات مرة واحدة (owner_kv "salaries")
// - وكلاء الشحن: owner_kv "sellers" — خصم كوينز زيادة على شحنهم + يحوّلوا من رصيدهم المدفوع لأعضاء

const COINS_PER_EGP = 50 // أقل سعر شحن (باقة الـ10 جنيه = 500 كوين)
const CONVERT_GAP = 60000
const SELL_GAP = 3000
const SELL_MAX = 200000 // أقصى تحويل واحد من الوكيل

function E() { return require(`${__hooks}/earnlib.js`) }
function ol() { return require(`${__hooks}/ownerlib.js`) }
function L() { return require(`${__hooks}/lib.js`) }
function G() { return require(`${__hooks}/gamelib.js`) }
function earn(tx, uid, amount, kind, o) {
  const r = new Record(tx.findCollectionByNameOrId("earnings"))
  r.set("uid", uid); r.set("amount", amount); r.set("kind", kind)
  r.set("src", o.src || ""); r.set("gift", o.gift || ""); r.set("room", o.room || ""); r.set("agency", "")
  r.set("base", o.base || 0); r.set("pct", o.pct || 0); r.set("avail", o.avail || Date.now())
  r.set("month", E().monthKey(Date.now())); r.set("cfgv", E().state(tx).v)
  tx.save(r)
  return r
}
function push(app, uid, msg) { try { require(`${__hooks}/pushlib.js`).send(app, uid, msg) } catch (_) {} }

// ===== نصيب صاحب الروم (من accrue، جوه نفس الـ transaction) =====
function roomShare(tx, x, P, base, avail) {
  const pct = P.cOn ? Number(P.roomPct) || 0 : 0
  if (!pct || !x.room) return 0
  let owner = ""
  // الغرف الصوتية (الحفلات) في "voice"، وغرف الكتابة في "rooms" — كان بيدور في rooms بس، فصاحب الروم الصوتي عمره ما خد نصيبه
  try { owner = tx.findRecordById("voice", x.room).getString("owner") } catch (_) {
    try { owner = tx.findRecordById("rooms", x.room).getString("owner") } catch (_) { return 0 }
  }
  // غرفة رسمية (مالهاش صاحب)، أو صاحبها هو اللي بعت الهدية، أو هو اللي استلمها (ماسه كامل): مفيش نصيب
  if (!owner || owner === x.from || owner === x.to) return 0
  const amount = Math.floor(base * pct / 100)
  if (amount <= 0) return 0
  earn(tx, owner, amount, "room", { src: x.from, gift: x.giftId, room: x.room, base, pct, avail })
  return amount
}

// ===== تحويل الأرباح لكوينز =====
function convertInfo(P) {
  if (!P.on || !P.cOn || !P.convert || P.convert === "off") return null
  const rate = Number(P.rate) || 100
  const mult = P.convert === "plus10" ? 1.1 : 1
  // كل "rate" أرباح = جنيه = 50 كوين (أقل سعر شحن) × الزيادة
  return { mode: P.convert, rate, per: COINS_PER_EGP * mult, min: rate * 10 }
}
const coinsFor = (c, amount) => Math.floor(amount / c.rate * c.per)
function convert(app, me, body) {
  const b = body || {}, uid = me.id
  if (me.getBool("guest")) L().forbid("سجّل حسابك الأول")
  const P = E().policy(app), c = convertInfo(P)
  if (!c) L().fail("تحويل الأرباح لكوينز مقفول دلوقتي")
  const amount = Math.floor(Number(b.amount) || 0)
  if (amount < c.min) L().fail("أقل تحويل " + c.min + " أرباح")
  let out
  app.runInTransaction((tx) => {
    const now = Date.now()
    const last = tx.findRecordsByFilter("earnings", "uid = {:u} && kind = 'convert'", "-created", 1, 0, { u: uid })[0]
    if (last && now - Date.parse(last.getString("created").replace(" ", "T")) < CONVERT_GAP) L().fail("استنى دقيقة بين كل تحويل والتاني")
    const avail = E().sumQ(tx, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u} AND avail <= {:t}", { u: uid, t: now })
    if (amount > avail) L().fail("أرباحك الجاهزة " + avail + " بس")
    const coins = coinsFor(c, amount)
    if (coins <= 0) L().fail("المبلغ صغير")
    const r = earn(tx, uid, -amount, "convert", { base: coins, pct: c.mode === "plus10" ? 10 : 0 })
    G().addCoins(tx, uid, coins, "earn-convert", "تحويل " + amount + " أرباح لكوينز")
    out = { amount, coins, id: r.id, balance: G().wallet(tx, uid).getInt("coins") }
  })
  return out
}

// ===== رواتب المشرفين (فريق الإدارة) =====
function prevMonth() { return require(`${__hooks}/tgtlib.js`).prevMonth() }
function salaryAmount(P) { return P.on && P.cOn && P.mods && P.mods !== "off" ? Number(P.mods) || 0 : 0 }
function salaryList(app) {
  const rows = app.findRecordsByFilter("staff", "suspended = false", "created", 200, 0)
  const ROLES = ol().ROLES
  return rows.map((r) => ({ uid: r.getString("uid"), name: ol().nameOf(app, r.getString("uid")), role: (ROLES[r.getString("role")] || {}).name || r.getString("role") }))
    .filter((x) => x.uid && !ol().isOwner(app, x.uid))
}
function salaryReview(app) {
  const P = E().policy(app), month = prevMonth()
  const kv = ol().kv(app, "salaries")
  const done = (kv.months || {})[month] || null
  return { month, amount: salaryAmount(P), done, list: salaryList(app), history: Object.keys(kv.months || {}).sort().reverse().slice(0, 6).map((m) => Object.assign({ month: m }, kv.months[m])) }
}
function salaryPay(app, actor, month, skip, reason) {
  if (month !== prevMonth()) L().fail("الرواتب بتتصرف للشهر اللي فات بس")
  const P = E().policy(app), amount = salaryAmount(P)
  if (!amount) L().fail("رواتب المشرفين مقفولة")
  const kv = ol().kv(app, "salaries")
  kv.months = kv.months || {}
  if (kv.months[month]) L().fail("رواتب الشهر ده اتصرفت قبل كده")
  skip = Array.isArray(skip) ? skip.map(String) : []
  if (skip.length && String(reason || "").trim().length < 3) L().fail("اكتب سبب الاستبعاد")
  const list = salaryList(app).filter((x) => skip.indexOf(x.uid) < 0)
  if (!list.length) L().fail("مفيش حد يتصرفله")
  app.runInTransaction((tx) => { for (const x of list) earn(tx, x.uid, amount, "salary", { gift: "salary:" + month }) })
  const total = amount * list.length
  kv.months[month] = { at: Date.now(), by: ol().nameOf(app, actor), total, n: list.length, amount, skipped: skip.length }
  ol().setKv(app, "salaries", kv)
  ol().audit(app, actor, "money", "صرف رواتب المشرفين لشهر " + month + ": " + list.length + " × " + amount + " أرباح" + (skip.length ? " (استبعد " + skip.length + ")" : ""), "", { month, amount, n: list.length, skip, reason: String(reason || "").slice(0, 120) })
  for (const x of list) push(app, x.uid, { title: "💼 راتب الشهر نزل", body: amount + " أرباح اتضافوا لأرباحك", url: "#/earnings", tag: "salary" })
  return { total, n: list.length }
}

// ===== وكلاء الشحن =====
function sellers(app) { const k = ol().kv(app, "sellers"); return Array.isArray(k.uids) ? k.uids : [] }
function isSeller(app, uid) { return !!uid && sellers(app).indexOf(uid) >= 0 }
function sellerPct(P) { return P.on && P.cOn ? Number(P.seller) || 0 : 0 }
function findMember(app, who) {
  const s = String(who == null ? "" : who).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim()
  // الأرقام المميزة القصيرة (زي 777) أرقام أعضاء برضه: أي رقم من ١ لـ ١٠ أرقام
  if (/^\d{1,10}$/.test(s)) { try { return app.findFirstRecordByFilter("users", "num = {:n}", { n: parseInt(s, 10) }) } catch (_) { return null } }
  if (/^[a-zA-Z0-9]{5,30}$/.test(s)) { try { return app.findRecordById("users", s) } catch (_) { return null } }
  return null
}
function sellerList(app) {
  return sellers(app).map((u) => {
    let num = 0
    try { num = app.findRecordById("users", u).getInt("num") } catch (_) {}
    return { uid: u, name: ol().nameOf(app, u), num }
  })
}
function sellerSet(app, actor, who, on) {
  const u = findMember(app, who)
  if (!u) L().fail("العضو مش موجود — اكتب رقم العضو")
  const k = ol().kv(app, "sellers"), list = Array.isArray(k.uids) ? k.uids : []
  const i = list.indexOf(u.id)
  if (on && i < 0) { if (list.length >= 100) L().fail("وصلت لأقصى عدد وكلاء"); list.push(u.id) }
  if (!on && i >= 0) list.splice(i, 1)
  k.uids = list
  ol().setKv(app, "sellers", k)
  ol().audit(app, actor, "money", (on ? "إضافة وكيل شحن: " : "شيل وكيل شحن: ") + u.getString("name"), u.id, {})
  return sellerList(app)
}
// بيتنادي من قبول الشحن: الوكيل بياخد كوينز زيادة بنسبة الخصم
function topupBonus(tx, uid, coins) {
  if (!isSeller(tx, uid)) return 0
  const pct = sellerPct(E().policy(tx))
  const extra = Math.floor(coins * pct / 100)
  if (extra > 0) G().addCoins(tx, uid, extra, "topup", "خصم وكيل الشحن " + pct + "%")
  return extra
}
// الوكيل بيحوّل كوينز من رصيده المدفوع لعضو (بتوصله كوينز مدفوعة)
function sellerSend(app, me, body) {
  const b = body || {}, uid = me.id
  if (!isSeller(app, uid)) L().forbid("الخدمة دي لوكلاء الشحن بس")
  const coins = Math.floor(Number(b.coins) || 0)
  if (coins < 100) L().fail("أقل تحويل " + require(`${__hooks}/cu.js`).c(100) + " كوين")
  if (coins > SELL_MAX) L().fail("أقصى تحويل " + require(`${__hooks}/cu.js`).c(SELL_MAX) + " كوين")
  const to = findMember(app, b.to)
  if (!to) L().fail("العضو مش موجود — اكتب رقم العضو")
  if (to.id === uid) L().fail("ماينفعش تحوّل لنفسك")
  if (to.getBool("guest")) L().fail("العضو ده زائر")
  let out
  app.runInTransaction((tx) => {
    const k = ol().kv(tx, "sellers")
    const last = (k.last || {})[uid] || 0
    if (Date.now() - last < SELL_GAP) L().fail("استنى ثواني وجرب تاني")
    const w = G().wallet(tx, uid)
    const paid = Math.min(w.getInt("paid"), w.getInt("coins"))
    if (coins > paid) L().fail("رصيدك المشحون " + require(`${__hooks}/cu.js`).c(paid) + " كوين بس")
    G().addCoins(tx, uid, -coins, "seller-out", "تحويل لـ " + to.getString("name") + " (" + (to.getInt("num") || to.id) + ")")
    G().addCoins(tx, to.id, coins, "topup", "شحن من وكيل الشحن " + me.getString("name"))
    k.last = k.last || {}; k.last[uid] = Date.now()
    ol().setKv(tx, "sellers", k)
    out = { coins, to: { name: to.getString("name"), num: to.getInt("num") }, balance: G().wallet(tx, uid).getInt("coins"), paid: paid - coins }
  })
  ol().audit(app, uid, "money", "وكيل شحن حوّل " + require(`${__hooks}/cu.js`).c(coins) + " كوين لـ " + to.getString("name"), to.id, { coins })
  push(app, to.id, { title: "🪙 الكوينز وصلت!", body: "اتشحنلك " + require(`${__hooks}/cu.js`).c(coins) + " كوين من وكيل الشحن", url: "#/games", tag: "topup" })
  return out
}
function sellerMe(app, uid) {
  if (!isSeller(app, uid)) return null
  const w = G().wallet(app, uid)
  const rows = app.findRecordsByFilter("coinlog", "owner = {:u} && kind = 'seller-out'", "-created", 15, 0, { u: uid })
  return { pct: sellerPct(E().policy(app)), coins: w.getInt("coins"), paid: Math.min(w.getInt("paid"), w.getInt("coins")), recent: rows.map((r) => ({ coins: -r.getInt("amount"), note: r.getString("note"), created: r.getString("created") })) }
}

module.exports = { COINS_PER_EGP, roomShare, convertInfo, coinsFor, convert, salaryReview, salaryPay, sellers, isSeller, sellerList, sellerSet, topupBonus, sellerSend, sellerMe, findMember }
