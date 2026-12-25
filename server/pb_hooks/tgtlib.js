// 🏅 التارجت (المرحلة التالتة)
// - اليوم الصالح: ساعات على المايك (كرسي في غرفة صوتية وموجود فعلاً) + (لو مطلوب) أرباح هدايا في نفس اليوم
// - مكافأة المضيف الجديد: مبلغ أرباح ثابت لكل يوم صالح في أول أيامه (أوتوماتيك، وبتستنى زي أي أرباح)
// - مكافأة جلب مضيف: لما المضيف اللي جبته يكمّل 7 أيام صالحة (مرة واحدة، أوتوماتيك)
// - البونص الشهري: نسبة من أرباح هدايا الشهر حسب المستوى — بيتحسب بعد ما الشهر يخلص، والمالك بيراجعه ويصرفه
// كله «أرباح» (مش كوينز)، وكله من الـ hooks بس.
const DAY = 86400000
const E = () => require(`${__hooks}/earnlib.js`)
const CT = () => require(`${__hooks}/cairo.js`)
const ol = () => require(`${__hooks}/ownerlib.js`)
const KV = "tgtbonus"
const INVITE_DAYS = 7

// المستويات: [أقل أيام صالحة، أقل أرباح هدايا في الشهر]
const TIER_SETS = {
  easy: [[8, 30000], [12, 100000], [16, 250000], [20, 600000], [24, 1500000]],
  mid: [[10, 50000], [15, 150000], [20, 400000], [24, 1000000], [26, 2500000]],
  hard: [[15, 100000], [20, 300000], [24, 800000], [26, 2000000], [28, 5000000]],
}
const NAMES = ["برونزي", "فضي", "دهبي", "بلاتيني", "ماسي"]
function tiers(P) {
  const set = (TIER_SETS[P.tierSet] || TIER_SETS.mid).slice(0, P.tiers || 4)
  return set.map((t, i) => ({ n: i + 1, name: NAMES[i], days: t[0], earn: t[1], pct: Math.round((P.topBonus * (i + 1) / set.length) * 10) / 10 }))
}
function tierOf(P, days, earn) {
  let r = null
  for (const t of tiers(P)) if (days >= t.days && earn >= t.earn) r = t
  return r
}

const dayKey = (ms) => CT().dateStr(ms)
const on = (P) => !!(P && P.on && P.tOn)
// أيام المايك بتتعد لو التارجت شغال أو نظام راتب الماس شغال
const track = (P) => on(P) || !!(P && P.on && P.mode === "salary")

function eligible(app, uid, P) {
  if (P.who === "all") return true
  try {
    const m = require(`${__hooks}/agencylib.js`).membership(app, uid)
    if (!m) return false
    return app.findRecordById("agencies", m.getString("agency")).getString("status") === "active"
  } catch (_) { return false }
}

function dayRec(tx, uid, day) {
  try { return tx.findFirstRecordByFilter("host_days", "uid = {:u} && day = {:d}", { u: uid, d: day }) } catch (_) {}
  const r = new Record(tx.findCollectionByNameOrId("host_days"))
  r.set("uid", uid); r.set("day", day); r.set("month", day.slice(0, 7)); r.set("mic", 0); r.set("earn", 0); r.set("valid", false); r.set("paid", 0)
  return r
}

function put(tx, uid, amount, kind, src, ref, P) {
  const r = new Record(tx.findCollectionByNameOrId("earnings"))
  const now = Date.now()
  r.set("uid", uid); r.set("amount", amount); r.set("kind", kind); r.set("src", src || ""); r.set("gift", ref || "")
  r.set("base", 0); r.set("pct", 0); r.set("avail", now + (P.holdDays || 7) * DAY); r.set("month", E().monthKey(now)); r.set("cfgv", E().state(tx).v)
  tx.save(r)
}

function createdMs(app, uid) {
  try { return new Date(app.findRecordById("users", uid).getString("created").replace(" ", "T")).getTime() } catch (_) { return 0 }
}

// اليوم بقى صالح: علّمه، وادفع مكافأة المضيف الجديد ومكافأة اللي جابه لو مستحقين
function markValid(tx, r, P) {
  const uid = r.getString("uid"), day = r.getString("day")
  r.set("valid", true)
  if (!on(P) || !eligible(tx, uid, P)) { tx.save(r); return }
  // المضيف الجديد: حسابه عمره ٣٠ يوم أو أقل وقت أول يوم صالح، والمكافأة في أول newDays يوم من أول يوم صالح
  const first = new DynamicModel({ d: "" })
  try { tx.db().newQuery("SELECT MIN(day) AS d FROM host_days WHERE uid = {:u} AND valid = TRUE").bind({ u: uid }).one(first) } catch (_) {}
  const firstDay = first.d || day
  const firstMs = Date.parse(firstDay + "T12:00:00Z")
  const age0 = Math.floor((firstMs - createdMs(tx, uid)) / DAY)
  const since = Math.round((Date.parse(day + "T12:00:00Z") - firstMs) / DAY)
  if (age0 <= 30 && since < P.newDays && P.newAmt > 0) {
    r.set("paid", P.newAmt)
    tx.save(r)
    put(tx, uid, P.newAmt, "newbie", "", day, P)
  } else tx.save(r)
  // اللي جابه: بعد INVITE_DAYS أيام صالحة، وحسابه عمره ٦٠ يوم أو أقل
  try {
    const u = tx.findRecordById("users", uid)
    const by = u.getString("invitedBy")
    if (by && by !== uid && P.invite > 0 && (Date.now() - createdMs(tx, uid)) <= 60 * DAY) {
      const n = E().sumQ(tx, "SELECT COUNT(*) AS n FROM host_days WHERE uid = {:u} AND valid = TRUE", { u: uid })
      const done = E().sumQ(tx, "SELECT COUNT(*) AS n FROM earnings WHERE kind = 'invite' AND src = {:u}", { u: uid })
      if (n >= INVITE_DAYS && !done) put(tx, by, P.invite, "invite", uid, "invite:" + uid, P)
    }
  } catch (_) {}
}

function check(tx, r, P) {
  if (r.getBool("valid")) return false
  // نظام الراتب: اليوم الصالح = ساعات المايك بس (زي فوفو)
  const SAL = P.mode === "salary" && !on(P)
  const vh = SAL ? require(`${__hooks}/sallib.js`).config(tx).validH : (P.validH || 2)
  if (r.getInt("mic") < vh * 60) return false
  if (!SAL && P.needEarn && r.getInt("earn") <= 0) return false
  markValid(tx, r, P)
  return true
}

// كل دقيقة (من فحص الغرف الصوتية): اللي على الكرسي وموجود فعلاً = دقيقة مايك
function tickMic(app, uids) {
  if (!uids.length) return
  const P = E().policy(app)
  if (!track(P)) return
  const day = dayKey(Date.now())
  for (const uid of uids) {
    try {
      app.runInTransaction((tx) => {
        const r = dayRec(tx, uid, day)
        r.set("mic", r.getInt("mic") + 1)
        if (!check(tx, r, P)) tx.save(r)
      })
    } catch (err) { console.log("target mic: " + err) }
  }
}

// هدية عملت أرباح للمضيف (جوه نفس الـ transaction بتاعة الهدية)
function onEarn(tx, uid, amount, P) {
  if (!on(P) || amount <= 0) return
  const r = dayRec(tx, uid, dayKey(Date.now()))
  r.set("earn", r.getInt("earn") + amount)
  if (!check(tx, r, P)) tx.save(r)
}

// تقدّم المضيف (لصفحة «أرباحي»)
function progress(app, uid, P) {
  const now = Date.now()
  const day = dayKey(now), month = day.slice(0, 7)
  let today = { mic: 0, earn: 0, valid: false }
  try { const r = app.findFirstRecordByFilter("host_days", "uid = {:u} && day = {:d}", { u: uid, d: day }); today = { mic: r.getInt("mic"), earn: r.getInt("earn"), valid: r.getBool("valid") } } catch (_) {}
  const days = E().sumQ(app, "SELECT COUNT(*) AS n FROM host_days WHERE uid = {:u} AND month = {:m} AND valid = TRUE", { u: uid, m: month })
  const gifts = E().sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u} AND month = {:m} AND kind = 'gift'", { u: uid, m: month })
  const list = tiers(P)
  const cur = tierOf(P, days, gifts)
  const next = list.find((t) => !cur || t.n === cur.n + 1) || null
  const newbie = E().sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u} AND kind = 'newbie'", { u: uid })
  const lastDay = CT().dateStr(CT().monthStart(CT().monthStart(now) + 32 * DAY) - DAY)
  return {
    on: on(P), validH: P.validH, needEarn: P.needEarn, today, month, days, gifts, tiers: list,
    tier: cur, next, bonus: cur ? Math.floor(gifts * cur.pct / 100) : 0, monthEnd: lastDay,
    newAmt: P.newAmt, newDays: P.newDays, newbieTotal: newbie, invite: P.invite, inviteDays: INVITE_DAYS,
  }
}

// ===== البونص الشهري =====
function prevMonth(now) { return E().monthKey(CT().monthStart(now || Date.now()) - DAY) }

function compute(app, month, P) {
  P = P || E().policy(app)
  const rows = arrayOf(new DynamicModel({ uid: "", days: 0 }))
  app.db().newQuery("SELECT uid, SUM(CASE WHEN valid THEN 1 ELSE 0 END) AS days FROM host_days WHERE month = {:m} GROUP BY uid").bind({ m: month }).all(rows)
  const out = []
  for (const r of rows) {
    const gifts = E().sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u} AND month = {:m} AND kind = 'gift'", { u: r.uid, m: month })
    const t = tierOf(P, r.days, gifts)
    if (!t) continue
    const paid = E().sumQ(app, "SELECT COALESCE(SUM(amount),0) AS n FROM earnings WHERE uid = {:u} AND kind = 'bonus' AND gift = {:g}", { u: r.uid, g: "bonus:" + month })
    out.push({ uid: r.uid, name: ol().nameOf(app, r.uid), days: r.days, gifts, tier: t.name, pct: t.pct, bonus: Math.floor(gifts * t.pct / 100), paid, ok: eligible(app, r.uid, P) })
  }
  out.sort((a, b) => b.bonus - a.bonus)
  return out
}

function review(app) {
  const P = E().policy(app)
  const month = prevMonth()
  const kv = ol().kv(app, KV)
  const done = (kv.months || {})[month] || null
  const list = compute(app, month, P)
  return { month, done, list, total: list.filter((x) => x.ok && !x.paid).reduce((s, x) => s + x.bonus, 0), history: Object.keys(kv.months || {}).sort().reverse().slice(0, 6).map((m) => Object.assign({ month: m }, kv.months[m])) }
}

// المالك بيصرف بونص الشهر اللي فات (مرة واحدة) — skip = أعضاء مستبعدين بسبب
function pay(app, actor, month, skip, reason) {
  const L = require(`${__hooks}/lib.js`)
  if (month !== prevMonth()) L.fail("البونص بيتصرف للشهر اللي فات بس")
  const kv = ol().kv(app, KV)
  kv.months = kv.months || {}
  if (kv.months[month]) L.fail("بونص الشهر ده اتصرف قبل كده")
  skip = Array.isArray(skip) ? skip.map(String) : []
  if (skip.length && String(reason || "").trim().length < 3) L.fail("اكتب سبب الاستبعاد")
  const P = E().policy(app)
  const list = compute(app, month, P)
  let total = 0, n = 0
  app.runInTransaction((tx) => {
    for (const x of list) {
      if (!x.ok || x.paid || x.bonus <= 0 || skip.indexOf(x.uid) >= 0) continue
      const r = new Record(tx.findCollectionByNameOrId("earnings"))
      r.set("uid", x.uid); r.set("amount", x.bonus); r.set("kind", "bonus"); r.set("gift", "bonus:" + month)
      r.set("base", x.gifts); r.set("pct", x.pct); r.set("avail", Date.now()); r.set("month", E().monthKey(Date.now())); r.set("cfgv", E().state(tx).v)
      tx.save(r)
      total += x.bonus; n++
    }
  })
  kv.months[month] = { at: Date.now(), by: ol().nameOf(app, actor), total, n, skipped: skip.length }
  ol().setKv(app, KV, kv)
  ol().audit(app, actor, "money", "صرف بونص التارجت لشهر " + month + ": " + n + " مضيف · " + total + " أرباح" + (skip.length ? " (استبعد " + skip.length + ")" : ""), "", { month, total, n, skip, reason: String(reason || "").slice(0, 120) })
  for (const x of list) {
    if (!x.ok || x.paid || x.bonus <= 0 || skip.indexOf(x.uid) >= 0) continue
    try { require(`${__hooks}/pushlib.js`).send(app, x.uid, { title: "🏅 بونص التارجت نزل!", body: "مستوى " + x.tier + " — " + x.bonus + " أرباح اتضافوا لأرباحك", url: "#/earnings", tag: "target" }) } catch (_) {}
  }
  return { total, n }
}

module.exports = { TIER_SETS, tiers, tierOf, tickMic, onEarn, progress, compute, review, pay, prevMonth, INVITE_DAYS }
