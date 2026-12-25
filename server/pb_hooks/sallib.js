// 💎 راتب المضيف بالماس (نص شهري — زي سياسة فوفو، على أسعارنا: ١٬٥٠٠٬٠٠٠ ماس = ١٬٠٠٠ جنيه)
// - كل هدية مدفوعة بتدي المضيف «ماس» بنفس عدد كوينزها (بالأرقام اللي العضو شايفها ×30)، وهدايا الحظ بنسبة (luckyPct)
//   الكوينز المجانية مابتعملش ماس. الماس بيتسجل في earnings بـ kind = "dia" و amount = 0 (مش فلوس) و base = الكوينز الداخلية
//   و month = الشهر (توقيت مصر) و pct = نص الشهر (1 = من ١ لـ ١٥، 2 = من ١٦ لآخر الشهر)
// - آخر كل نص: المستوى = أعلى صف وصله (أقل من أول صف = مفيش راتب)، ولو ماكمّلش أيام الصف ياخد missPct% بس
//   الراتب: المضيف hostPct% والوكيل الباقي. المالك بيراجع ويصرف (مرة واحدة) → earnings بـ kind "hsal" / "asal" + مكافأة VIP
// - الإعدادات (الجدول والنسب) في config/salary، والتشغيل من سياسة الأرباح (mode = "salary")
const DAY = 86400000
const E = () => require(`${__hooks}/earnlib.js`)
const CT = () => require(`${__hooks}/cairo.js`)
const ol = () => require(`${__hooks}/ownerlib.js`)
const KV = "salpaid"
const SHOW = 30 // الكوينز بتتعرض ×30
const PER_EGP = 1500 // ١٬٥٠٠ كوين (معروضة) = ١ جنيه

// الجدول الافتراضي: نفس صفوف وأيام فوفو، والراتب بنفس نسبتهم من قيمة الهدايا (الماس بالأرقام المعروضة، الراتب بالجنيه)
const DEFAULT_TIERS = [
  [200000, 10, 96, 0, 0], [300000, 10, 144, 0, 0], [600000, 7, 246, 0, 0], [1000000, 7, 410, 0, 0],
  [1500000, 7, 615, 0, 0], [2000000, 5, 820, 0, 0], [3200000, 5, 1312, 3, 7], [5000000, 0, 2050, 3, 15],
  [7500000, 0, 3075, 3, 15], [10000000, 0, 4100, 4, 7], [15000000, 0, 6150, 4, 7], [20000000, 0, 8200, 4, 15],
  [25000000, 0, 10250, 5, 7], [40000000, 0, 16400, 5, 15], [60000000, 0, 24600, 5, 15], [80000000, 0, 32800, 5, 15],
  [100000000, 0, 41000, 5, 15], [200000000, 0, 82000, 6, 15], [300000000, 0, 123000, 6, 15], [400000000, 0, 164000, 6, 15],
].map((t) => ({ dia: t[0], days: t[1], egp: t[2], vip: t[3], vipDays: t[4] }))
const DEFAULTS = { tiers: DEFAULT_TIERS, hostPct: 80, missPct: 70, luckyPct: 10, validH: 2 }

const num = (v, lo, hi, d) => { const x = Math.floor(Number(v)); return Number.isFinite(x) && x >= lo && x <= hi ? x : d }
function cleanTiers(list) {
  if (!Array.isArray(list)) return null
  const out = []
  for (const t of list.slice(0, 40)) {
    const dia = num(t && t.dia, 1000, 1e12, 0), egp = num(t && t.egp, 1, 1e8, 0)
    if (!dia || !egp) continue
    out.push({ dia, days: num(t.days, 0, 15, 0), egp, vip: num(t.vip, 0, 8, 0), vipDays: num(t.vipDays, 0, 90, 0) })
  }
  out.sort((a, b) => a.dia - b.dia)
  // كل صف أعلى لازم راتبه أعلى (مايبقاش فيه صف أعلى بفلوس أقل)
  for (let i = 1; i < out.length; i++) if (out[i].dia === out[i - 1].dia || out[i].egp < out[i - 1].egp) return null
  return out.length ? out : null
}
function config(app) {
  let d = {}
  try { d = JSON.parse(app.findRecordById("config", "salary").getString("data") || "{}") || {} } catch (_) { d = {} }
  return {
    tiers: cleanTiers(d.tiers) || DEFAULT_TIERS,
    hostPct: num(d.hostPct, 50, 100, DEFAULTS.hostPct),
    missPct: num(d.missPct, 0, 100, DEFAULTS.missPct),
    luckyPct: num(d.luckyPct, 0, 100, DEFAULTS.luckyPct),
    validH: num(d.validH, 1, 6, DEFAULTS.validH),
  }
}
function saveConfig(app, actor, b) {
  const L = require(`${__hooks}/lib.js`)
  const cur = config(app)
  const next = Object.assign({}, cur)
  if (b && "tiers" in b) { const t = cleanTiers(b.tiers); if (!t) L.fail("الجدول فيه غلط: كل صف لازم يبقى أعلى في الماس والراتب من اللي قبله"); next.tiers = t }
  if (b && "hostPct" in b) next.hostPct = num(b.hostPct, 50, 100, cur.hostPct)
  if (b && "missPct" in b) next.missPct = num(b.missPct, 0, 100, cur.missPct)
  if (b && "luckyPct" in b) next.luckyPct = num(b.luckyPct, 0, 100, cur.luckyPct)
  if (b && "validH" in b) next.validH = num(b.validH, 1, 6, cur.validH)
  let r
  try { r = app.findRecordById("config", "salary") } catch (_) { r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "salary") }
  r.set("data", JSON.stringify(next))
  app.save(r)
  ol().audit(app, actor, "earn", "عدّل جدول راتب الماس (" + next.tiers.length + " صف · المضيف " + next.hostPct + "% · ناقص أيام " + next.missPct + "%)", "", { cfg: next })
  return next
}
const on = (P) => !!(P && P.on && P.mode === "salary")

// نص الشهر: { m: "YYYY-MM", h: 1|2, from: "YYYY-MM-01", to: "YYYY-MM-15", key }
function half(ms) {
  const d = CT().dateStr(ms == null ? Date.now() : ms)
  const m = d.slice(0, 7), h = parseInt(d.slice(8, 10), 10) <= 15 ? 1 : 2
  return mk(m, h)
}
function mk(m, h) { return { m, h, from: m + (h === 1 ? "-01" : "-16"), to: m + (h === 1 ? "-15" : "-31"), key: m + "-" + h } }
function prevHalf(ms) {
  const c = half(ms)
  if (c.h === 2) return mk(c.m, 1)
  const t = CT().local(CT().monthStart(ms == null ? Date.now() : ms) - DAY)
  return mk(t.toISOString().slice(0, 7), 2)
}
// آخر يوم في النص (للعرض)
function endDay(H) {
  if (H.h === 1) return H.m + "-15"
  const y = +H.m.slice(0, 4), mo = +H.m.slice(5, 7)
  return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10)
}

// 🎁 هدية اتبعتت والنظام على الراتب: سجّل الماس (جوه transaction الهدية)
function addDia(tx, x, base, agency, P, cfg) {
  const amount = x.lucky ? Math.floor(base * cfg.luckyPct / 100) : base
  if (amount <= 0) return 0
  const H = half()
  const r = new Record(tx.findCollectionByNameOrId("earnings"))
  r.set("uid", x.to); r.set("amount", 0); r.set("kind", "dia"); r.set("src", x.from || ""); r.set("gift", x.giftId || "")
  r.set("room", x.room || ""); r.set("agency", agency ? agency.id : ""); r.set("base", amount); r.set("pct", H.h)
  r.set("avail", 0); r.set("month", H.m); r.set("cfgv", E().state(tx).v)
  tx.save(r)
  return amount
}

function diaOf(app, uid, H) {
  return E().sumQ(app, "SELECT COALESCE(SUM(base),0) AS n FROM earnings WHERE uid = {:u} AND kind = 'dia' AND month = {:m} AND pct = {:h}", { u: uid, m: H.m, h: H.h }) * SHOW
}
function daysOf(app, uid, H) {
  return E().sumQ(app, "SELECT COUNT(*) AS n FROM host_days WHERE uid = {:u} AND valid = TRUE AND day >= {:a} AND day <= {:b}", { u: uid, a: H.from, b: H.to })
}
function tierOf(cfg, dia) { let r = null; for (const t of cfg.tiers) if (dia >= t.dia) r = t; return r }
// الراتب بالجنيه: { total, host, agent, full (كمّل الأيام؟) }
function salaryOf(cfg, t, days) {
  if (!t) return { total: 0, host: 0, agent: 0, full: false }
  const full = days >= t.days
  const total = Math.floor(t.egp * (full ? 100 : cfg.missPct) / 100)
  const host = Math.floor(total * cfg.hostPct / 100)
  return { total, host, agent: total - host, full }
}

// تقدّم المضيف في النص ده (لصفحة «أرباحي»)
function progress(app, uid, P) {
  const cfg = config(app), H = half()
  const dia = diaOf(app, uid, H), days = daysOf(app, uid, H)
  let today = 0
  try { today = app.findFirstRecordByFilter("host_days", "uid = {:u} && day = {:d}", { u: uid, d: CT().dateStr(Date.now()) }).getInt("mic") } catch (_) {}
  const t = tierOf(cfg, dia)
  const next = cfg.tiers.find((x) => x.dia > dia) || null
  return {
    on: on(P), half: H.key, h: H.h, from: H.from, to: endDay(H), dia, days, mic: today, validH: cfg.validH,
    tier: t, next, pay: salaryOf(cfg, t, days), tiers: cfg.tiers, hostPct: cfg.hostPct, missPct: cfg.missPct, luckyPct: cfg.luckyPct, perEgp: PER_EGP,
  }
}

// كل المضيفين اللي جالهم ماس في نص معين
function compute(app, H, P) {
  P = P || E().policy(app)
  const cfg = config(app)
  const rows = arrayOf(new DynamicModel({ uid: "", n: 0, agency: "" }))
  app.db().newQuery("SELECT uid, SUM(base) AS n, MAX(agency) AS agency FROM earnings WHERE kind = 'dia' AND month = {:m} AND pct = {:h} GROUP BY uid").bind({ m: H.m, h: H.h }).all(rows)
  const out = []
  for (const r of rows) {
    const dia = r.n * SHOW
    const days = daysOf(app, r.uid, H)
    const t = tierOf(cfg, dia)
    const s = salaryOf(cfg, t, days)
    let agentUid = ""
    if (r.agency) { try { const a = app.findRecordById("agencies", r.agency); if (a.getString("status") === "active" && a.getString("owner") !== r.uid) agentUid = a.getString("owner") } catch (_) {} }
    const paid = E().sumQ(app, "SELECT COUNT(*) AS n FROM earnings WHERE uid = {:u} AND kind = 'hsal' AND gift = {:g}", { u: r.uid, g: "sal:" + H.key })
    out.push({
      uid: r.uid, name: ol().nameOf(app, r.uid), dia, days, tier: t ? t.dia : 0, need: t ? t.days : 0, full: s.full,
      total: s.total, host: s.host, agent: agentUid ? s.agent : 0, agentUid, agentName: agentUid ? ol().nameOf(app, agentUid) : "",
      vip: t && t.vip ? { level: t.vip, days: t.vipDays } : null, ok: !!t, paid: paid > 0,
    })
  }
  out.sort((a, b) => b.dia - a.dia)
  return out
}

function review(app) {
  const H = prevHalf()
  const kv = ol().kv(app, KV)
  const list = compute(app, H)
  const done = (kv.halves || {})[H.key] || null
  return {
    half: H.key, from: H.from, to: endDay(H), done, list, cfg: config(app),
    total: list.filter((x) => x.ok && !x.paid).reduce((s, x) => s + x.host + x.agent, 0),
    history: Object.keys(kv.halves || {}).sort().reverse().slice(0, 6).map((k) => Object.assign({ half: k }, kv.halves[k])),
  }
}

function grantVip(tx, uid, level, days) {
  const V = require(`${__hooks}/viplib.js`)
  let r
  try { r = tx.findRecordById("vips", uid) } catch (_) { r = new Record(tx.findCollectionByNameOrId("vips")); r.set("id", uid) }
  const own = V.owned(r)
  const now = Date.now()
  own[String(level)] = Math.max(own[String(level)] || 0, now) + days * DAY
  r.set("owned", own)
  // لو لابس مستوى أقل أو مفيش حاجة شغالة: يلبس مكافأته
  if (r.getInt("until") <= now || r.getInt("level") < level) { r.set("level", level); r.set("until", own[String(level)]); r.set("hiddenPieces", 0) }
  try { r.set("name", tx.findRecordById("users", uid).getString("name")) } catch (_) {}
  tx.save(r)
}

// المالك بيصرف رواتب النص اللي فات (مرة واحدة) — skip = مستبعدين بسبب
function pay(app, actor, key, skip, reason) {
  const L = require(`${__hooks}/lib.js`)
  const H = prevHalf()
  if (key !== H.key) L.fail("الرواتب بتتصرف للنص اللي فات بس")
  const kv = ol().kv(app, KV)
  kv.halves = kv.halves || {}
  if (kv.halves[H.key]) L.fail("رواتب النص ده اتصرفت قبل كده")
  skip = Array.isArray(skip) ? skip.map(String) : []
  if (skip.length && String(reason || "").trim().length < 3) L.fail("اكتب سبب الاستبعاد")
  const P = E().policy(app)
  const rate = P.rate || 100
  const list = compute(app, H, P)
  let total = 0, n = 0
  const now = Date.now()
  app.runInTransaction((tx) => {
    const put = (uid, egp, kind, src) => {
      if (egp <= 0) return
      const r = new Record(tx.findCollectionByNameOrId("earnings"))
      r.set("uid", uid); r.set("amount", egp * rate); r.set("kind", kind); r.set("src", src || ""); r.set("gift", "sal:" + H.key)
      r.set("base", 0); r.set("pct", 0); r.set("avail", now); r.set("month", E().monthKey(now)); r.set("cfgv", E().state(tx).v)
      tx.save(r)
    }
    for (const x of list) {
      if (!x.ok || x.paid || skip.indexOf(x.uid) >= 0) continue
      put(x.uid, x.host, "hsal", "")
      if (x.agentUid) put(x.agentUid, x.agent, "asal", x.uid)
      if (x.vip) grantVip(tx, x.uid, x.vip.level, x.vip.days)
      total += x.host + x.agent; n++
    }
  })
  kv.halves[H.key] = { at: now, by: ol().nameOf(app, actor), total, n, skipped: skip.length }
  ol().setKv(app, KV, kv)
  ol().audit(app, actor, "money", "صرف رواتب الماس (" + H.from + " ← " + endDay(H) + "): " + n + " مضيف · " + total + " جنيه" + (skip.length ? " (استبعد " + skip.length + ")" : ""), "", { half: H.key, total, n, skip, reason: String(reason || "").slice(0, 120) })
  for (const x of list) {
    if (!x.ok || x.paid || skip.indexOf(x.uid) >= 0) continue
    try { require(`${__hooks}/pushlib.js`).send(app, x.uid, { title: "💎 راتبك نزل!", body: x.host + " جنيه اتضافوا لأرباحك" + (x.vip ? " + VIP" + x.vip.level : ""), url: "#/earnings", tag: "sal" }) } catch (_) {}
  }
  return { total, n }
}

module.exports = { DEFAULTS, DEFAULT_TIERS, SHOW, PER_EGP, config, saveConfig, on, half, prevHalf, endDay, addDia, diaOf, daysOf, tierOf, salaryOf, progress, compute, review, pay }
