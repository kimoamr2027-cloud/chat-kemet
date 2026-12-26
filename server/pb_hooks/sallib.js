// 💎 راتب المضيف بالماس (أسبوعي — على طريقة فوفو، بأسعارنا: ١٬٥٠٠٬٠٠٠ ماس = ١٬٠٠٠ جنيه)
// - كل هدية مدفوعة بتدي المضيف «ماس» بنفس عدد كوينزها (بالأرقام اللي العضو شايفها ×30)، وهدايا الحظ بنسبة (luckyPct)
//   الكوينز المجانية مابتعملش ماس. الماس بيتسجل في earnings بـ kind = "dia" و amount = 0 (مش فلوس) و base = الكوينز الداخلية
//   و pct = رقم يوم أول الأسبوع (الاتنين، توقيت مصر) و month = شهر أول الأسبوع
// - آخر كل أسبوع (الأحد بالليل): المستوى = أعلى صف وصله (أقل من أول صف = مفيش راتب)، ولو ماكمّلش أيام الصف ياخد missPct% بس
//   الراتب: المضيف hostPct% والوكيل الباقي. المالك بيراجع ويصرف (مرة واحدة) → earnings بـ kind "hsal" / "asal" + مكافأة VIP
// - الإعدادات (الجدول والنسب) في config/salary، والتشغيل من سياسة الأرباح (mode = "salary")
const DAY = 86400000
const E = () => require(`${__hooks}/earnlib.js`)
const CT = () => require(`${__hooks}/cairo.js`)
const ol = () => require(`${__hooks}/ownerlib.js`)
const KV = "salpaid"
const SHOW = 30 // الكوينز بتتعرض ×30
const PER_EGP = 1500 // ١٬٥٠٠ كوين (معروضة) = ١ جنيه

// الجدول الافتراضي (أسبوعي): نص جدول فوفو النص شهري بنفس النسبة (الماس بالأرقام المعروضة، الراتب بالجنيه)
const DEFAULT_TIERS = [
  [100000, 5, 48, 0, 0], [150000, 5, 72, 0, 0], [300000, 4, 123, 0, 0], [500000, 4, 205, 0, 0],
  [750000, 4, 307, 0, 0], [1000000, 3, 410, 0, 0], [1600000, 3, 656, 3, 3], [2500000, 0, 1025, 3, 7],
  [3750000, 0, 1537, 3, 7], [5000000, 0, 2050, 4, 3], [7500000, 0, 3075, 4, 3], [10000000, 0, 4100, 4, 7],
  [12500000, 0, 5125, 5, 3], [20000000, 0, 8200, 5, 7], [30000000, 0, 12300, 5, 7], [40000000, 0, 16400, 5, 7],
  [50000000, 0, 20500, 5, 7], [100000000, 0, 41000, 6, 7], [150000000, 0, 61500, 6, 7], [200000000, 0, 82000, 6, 7],
].map((t) => ({ dia: t[0], days: t[1], egp: t[2], vip: t[3], vipDays: t[4] }))
const DEFAULTS = { tiers: DEFAULT_TIERS, hostPct: 80, missPct: 70, luckyPct: 10, validH: 2, exPct: 50 }
// 🔄 تبديل الماس بكوينز: بمضاعفات ١٬٥٠٠ ماس (= ٥٠ كوين داخلي)، والماس اللي يتبدّل بيتشال من عداد راتب الأسبوع
const EX_UNIT = 1500

const num = (v, lo, hi, d) => { const x = Math.floor(Number(v)); return Number.isFinite(x) && x >= lo && x <= hi ? x : d }
function cleanTiers(list) {
  if (!Array.isArray(list)) return null
  const out = []
  for (const t of list.slice(0, 40)) {
    const dia = num(t && t.dia, 1000, 1e12, 0), egp = num(t && t.egp, 1, 1e8, 0)
    if (!dia || !egp) continue
    out.push({ dia, days: num(t.days, 0, 7, 0), egp, vip: num(t.vip, 0, 8, 0), vipDays: num(t.vipDays, 0, 90, 0) })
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
    exPct: num(d.exPct, 0, 60, DEFAULTS.exPct),
    carry: !!d.carry,
    carryFrom: num(d.carryFrom, 0, 1e7, 0), // رقم أول أسبوع بيتحسب في الرصيد (الماس اللي قبله اتقفل بالنظام القديم)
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
  if (b && "exPct" in b) next.exPct = num(b.exPct, 0, 60, cur.exPct)
  if (b && "carry" in b) {
    // الرصيد لما يتفتح مايتقفلش: علشان ماس المضيفين مايضيعش
    if (cur.carry && !b.carry) L.fail("«الماس بيفضل في الرصيد» اتفتح ومينفعش يتقفل — علشان ماس المضيفين مايضيعش")
    next.carry = !!b.carry
    // أول ما الرصيد يتفتح: الرصيد يبدأ من الأسبوع ده (أو اللي فات لو رواتبه لسه ماتصرفتش) — علشان الماس القديم اللي اتصرف مايتحسبش تاني
    if (next.carry && !cur.carry) { const H = prevWeek(); next.carryFrom = (ol().kv(app, KV).weeks || {})[H.key] ? week().n : H.n }
  }
  let r
  try { r = app.findRecordById("config", "salary") } catch (_) { r = new Record(app.findCollectionByNameOrId("config")); r.set("id", "salary") }
  r.set("data", JSON.stringify(next))
  app.save(r)
  ol().audit(app, actor, "earn", "عدّل جدول راتب الماس (" + next.tiers.length + " صف · المضيف " + next.hostPct + "% · ناقص أيام " + next.missPct + "%" + (next.carry ? " · الماس بيفضل في الرصيد" : "") + ")", "", { cfg: next })
  return next
}
const on = (P) => !!(P && P.on && P.mode === "salary")

// الأسبوع (من الاتنين للأحد، توقيت مصر): { n: رقم يوم الاتنين، m: "YYYY-MM"، from، to، key: "YYYY-MM-DD" }
function week(ms) {
  const C = CT()
  const st = C.weekStart(ms == null ? Date.now() : ms)
  const n = C.dayNum(st)
  const from = C.dateStr(st), to = C.dateStr(C.dayStart(n + 6))
  return { n, m: from.slice(0, 7), from, to, key: from }
}
function prevWeek(ms) { const C = CT(); return week(C.dayStart(week(ms).n - 7)) }

// 🎁 هدية اتبعتت والنظام على الراتب: سجّل الماس (جوه transaction الهدية)
function addDia(tx, x, base, agency, P, cfg) {
  const amount = x.lucky ? Math.floor(base * cfg.luckyPct / 100) : base
  if (amount <= 0) return 0
  const H = week()
  const r = new Record(tx.findCollectionByNameOrId("earnings"))
  r.set("uid", x.to); r.set("amount", 0); r.set("kind", "dia"); r.set("src", x.from || ""); r.set("gift", x.giftId || "")
  r.set("room", x.room || ""); r.set("agency", agency ? agency.id : ""); r.set("base", amount); r.set("pct", H.n)
  r.set("avail", 0); r.set("month", H.m); r.set("cfgv", E().state(tx).v)
  tx.save(r)
  return amount
}

function diaOf(app, uid, H) {
  return E().sumQ(app, "SELECT COALESCE(SUM(base),0) AS n FROM earnings WHERE uid = {:u} AND kind = 'dia' AND pct = {:n} AND gift NOT LIKE 'sal:%'", { u: uid, n: H.n }) * SHOW
}
function daysOf(app, uid, H) {
  return E().sumQ(app, "SELECT COUNT(*) AS n FROM host_days WHERE uid = {:u} AND valid = TRUE AND day >= {:a} AND day <= {:b}", { u: uid, a: H.from, b: H.to })
}
// 💰 «الماس بيفضل في الرصيد» (cfg.carry): مفيش ماس بيتمسح آخر الأسبوع
// الرصيد = كل الماس − اللي اتبدّل بكوينز − اللي اتقبض راتب (صف dia بالسالب gift = "sal:<الأسبوع>")
const sumB = (app, sql, p) => E().sumQ(app, "SELECT COALESCE(SUM(base),0) AS n FROM earnings WHERE uid = {:u} AND kind = 'dia' AND pct >= {:f}" + sql, Object.assign({ f: config(app).carryFrom }, p))
function balOf(app, uid) { return sumB(app, "", { u: uid }) }
function cumOf(app, uid, n) { return sumB(app, " AND pct <= {:n}", { u: uid, n }) }
// ماس الراتب لأسبوع (بالأرقام المعروضة): في نظام الرصيد = الرصيد لحد آخر الأسبوع ده (ومايزيدش عن الرصيد دلوقتي)
function diaFor(app, uid, H, cfg) {
  if (!cfg.carry) return diaOf(app, uid, H)
  return Math.max(0, Math.min(cumOf(app, uid, H.n), balOf(app, uid))) * SHOW
}
// الماس المحجوز لراتب الأسبوع اللي فات لو لسه ماتصرفش (علشان مايتبدّلش بكوينز قبل الصرف)
function heldFor(app, uid, cfg) {
  if (!cfg.carry) return 0
  const H = prevWeek()
  if ((ol().kv(app, KV).weeks || {})[H.key]) return 0
  const t = tierOf(cfg, diaFor(app, uid, H, cfg))
  return t ? Math.ceil(t.dia / SHOW) : 0
}
// إجمالي الماس اللي في أرصدة المضيفين وقيمته (اللي على التطبيق لو اتصرف رواتب)
function heldAll(app, cfg) {
  const r = new DynamicModel({ n: 0, c: 0 })
  try { app.db().newQuery("SELECT COALESCE(SUM(b),0) AS n, COUNT(*) AS c FROM (SELECT SUM(base) AS b FROM earnings WHERE kind = 'dia' AND pct >= {:f} GROUP BY uid HAVING SUM(base) > 0)").bind({ f: cfg.carryFrom }).one(r) } catch (_) {}
  const dia = r.n * SHOW
  const top = cfg.tiers[cfg.tiers.length - 1]
  const ratio = top ? top.egp / (top.dia / PER_EGP) : 0 // الراتب من كل جنيه دفعه الأعضاء
  return { dia, hosts: r.c, egp: Math.round((dia / PER_EGP) * ratio), pct: Math.round(ratio * 100) }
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

// 🔒 جدول الرواتب مخفي: محدش يشوفه غير اللي المالك بعتهوله (أو لو فتحه للكل)
const SHARE = "salshare"
function share(app) { const k = ol().kv(app, SHARE); return { all: !!k.all, uids: Array.isArray(k.uids) ? k.uids : [] } }
function canSee(app, uid) { const k = share(app); return k.all || k.uids.indexOf(uid) >= 0 }
function shareList(app) {
  const k = share(app)
  return { all: k.all, list: k.uids.map((u) => { let num = 0; try { num = app.findRecordById("users", u).getInt("num") } catch (_) {} return { uid: u, name: ol().nameOf(app, u), num } }) }
}
function shareSet(app, actor, b) {
  const L = require(`${__hooks}/lib.js`)
  const k = share(app)
  if (b && "all" in b) {
    k.all = !!b.all
    ol().audit(app, actor, "earn", k.all ? "فتح جدول راتب الماس لكل الأعضاء" : "قفل جدول راتب الماس (يبان بس للي اتبعتلهم)", "", {})
  } else {
    const u = require(`${__hooks}/p4lib.js`).findMember(app, b && b.who)
    if (!u) L.fail("العضو مش موجود — اكتب رقم العضو")
    const i = k.uids.indexOf(u.id)
    if (b.on && i < 0) k.uids.push(u.id)
    if (!b.on && i >= 0) k.uids.splice(i, 1)
    ol().audit(app, actor, "earn", (b.on ? "بعت جدول راتب الماس لـ " : "شال جدول راتب الماس من ") + ol().nameOf(app, u.id), u.id, {})
    if (b.on && i < 0) { try { require(`${__hooks}/pushlib.js`).send(app, u.id, { title: "💎 جدول الرواتب", body: "الإدارة بعتتلك جدول راتب الماس — افتح «أرباحي»", url: "#/earnings", tag: "salt" }) } catch (_) {} }
  }
  ol().setKv(app, SHARE, { all: k.all, uids: k.uids })
  return shareList(app)
}

// تقدّم المضيف في الأسبوع ده (لصفحة «أرباحي»)
function progress(app, uid, P) {
  const cfg = config(app), H = week()
  const days = daysOf(app, uid, H)
  // نظام الرصيد: الماس = رصيدك كله، ناقص اللي محجوز لراتب الأسبوع اللي فات لو لسه ماتصرفش
  const bal = cfg.carry ? Math.max(0, balOf(app, uid)) * SHOW : 0
  const held = cfg.carry ? heldFor(app, uid, cfg) * SHOW : 0
  const dia = cfg.carry ? Math.max(0, bal - held) : diaOf(app, uid, H)
  let today = 0
  try { today = app.findFirstRecordByFilter("host_days", "uid = {:u} && day = {:d}", { u: uid, d: CT().dateStr(Date.now()) }).getInt("mic") } catch (_) {}
  const t = tierOf(cfg, dia)
  const nx = cfg.tiers.find((x) => x.dia > dia) || null
  const see = canSee(app, uid)
  // مش مسموحله يشوف الجدول: يعرف ماسه وأيامه وراتبه المتوقع والمستوى الجاي بالماس بس (من غير جدول الرواتب)
  const next = nx ? (see ? nx : { dia: nx.dia, days: nx.days }) : null
  return {
    on: on(P), week: H.key, from: H.from, to: H.to, dia, days, mic: today, validH: cfg.validH,
    tier: t ? { dia: t.dia, days: t.days } : null, next, pay: salaryOf(cfg, t, days), see, tiers: see ? cfg.tiers : [], ex: cfg.exPct > 0 ? { pct: cfg.exPct, unit: EX_UNIT, coins: Math.floor(EX_UNIT * cfg.exPct / 100) } : null, hostPct: cfg.hostPct, missPct: cfg.missPct, luckyPct: cfg.luckyPct, perEgp: PER_EGP,
    carry: cfg.carry, bal, held, left: t ? dia - Math.ceil(t.dia / SHOW) * SHOW : dia,
  }
}

// 🔄 المضيف بيبدّل ماس الأسبوع ده بكوينز (كوينز مجانية: مابتعملش ماس تاني لو اتبعتت هدية)
function exchange(app, me, body) {
  const L = require(`${__hooks}/lib.js`)
  if (me.getBool("guest")) L.forbid("سجّل حسابك الأول")
  const P = E().policy(app)
  if (!on(P)) L.fail("نظام الماس مش شغال")
  const cfg = config(app)
  if (!cfg.exPct) L.fail("تبديل الماس مقفول دلوقتي")
  const shown = Math.floor(Number(body && body.amount) || 0)
  if (shown < EX_UNIT || shown % EX_UNIT) L.fail("التبديل بمضاعفات " + EX_UNIT + " ماس بس")
  const base = shown / SHOW // ماس داخلي
  const coins = Math.floor(base * cfg.exPct / 100) // كوينز داخلي (العضو بيشوفها ×30)
  let out
  app.runInTransaction((tx) => {
    const H = week()
    const last = tx.findRecordsByFilter("earnings", "uid = {:u} && kind = 'dia' && base < 0", "-created", 1, 0, { u: me.id })[0]
    if (last && Date.now() - Date.parse(last.getString("created").replace(" ", "T")) < 10000) L.fail("استنى شوية بين كل تبديل والتاني")
    const have = cfg.carry
      ? balOf(tx, me.id) - heldFor(tx, me.id, cfg)
      : E().sumQ(tx, "SELECT COALESCE(SUM(base),0) AS n FROM earnings WHERE uid = {:u} AND kind = 'dia' AND pct = {:n} AND gift NOT LIKE 'sal:%'", { u: me.id, n: H.n })
    if (base > have) L.fail((cfg.carry ? "رصيد ماسك المتاح للتبديل " : "ماسك الأسبوع ده ") + (Math.max(0, have) * SHOW) + " بس")
    const r = new Record(tx.findCollectionByNameOrId("earnings"))
    r.set("uid", me.id); r.set("amount", 0); r.set("kind", "dia"); r.set("src", ""); r.set("gift", "ex"); r.set("room", "")
    r.set("agency", ""); r.set("base", -base); r.set("pct", H.n); r.set("avail", 0); r.set("month", H.m); r.set("cfgv", E().state(tx).v)
    tx.save(r)
    const G = require(`${__hooks}/gamelib.js`)
    G.addCoins(tx, me.id, coins, "dia-ex", "تبديل " + shown + " ماس")
    out = { dia: shown, coins: coins * SHOW, left: (have - base) * SHOW, balance: G.wallet(tx, me.id).getInt("coins") }
  })
  return out
}

// كل المضيفين اللي جالهم ماس في أسبوع معين
function compute(app, H, P) {
  P = P || E().policy(app)
  const cfg = config(app)
  const rows = arrayOf(new DynamicModel({ uid: "", n: 0, agency: "" }))
  if (cfg.carry) app.db().newQuery("SELECT uid, SUM(base) AS n, MAX(agency) AS agency FROM earnings WHERE kind = 'dia' AND pct >= {:f} AND pct <= {:n} GROUP BY uid HAVING SUM(base) > 0").bind({ n: H.n, f: cfg.carryFrom }).all(rows)
  else app.db().newQuery("SELECT uid, SUM(base) AS n, MAX(agency) AS agency FROM earnings WHERE kind = 'dia' AND pct = {:n} AND gift NOT LIKE 'sal:%' GROUP BY uid").bind({ n: H.n }).all(rows)
  const out = []
  for (const r of rows) {
    const dia = cfg.carry ? Math.max(0, Math.min(r.n, balOf(app, r.uid))) * SHOW : r.n * SHOW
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
      use: cfg.carry && t ? Math.ceil(t.dia / SHOW) : 0, // ماس داخلي بيتشال من الرصيد مع الصرف
    })
  }
  out.sort((a, b) => b.dia - a.dia)
  return out
}

function review(app) {
  const H = prevWeek()
  const kv = ol().kv(app, KV)
  const list = compute(app, H)
  const done = (kv.weeks || {})[H.key] || null
  return {
    week: H.key, from: H.from, to: H.to, done, list, cfg: config(app),
    total: list.filter((x) => x.ok && !x.paid).reduce((s, x) => s + x.host + x.agent, 0),
    held: config(app).carry ? heldAll(app, config(app)) : null,
    share: shareList(app),
    history: Object.keys(kv.weeks || {}).sort().reverse().slice(0, 6).map((k) => Object.assign({ week: k }, kv.weeks[k])),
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

// المالك بيصرف رواتب الأسبوع اللي فات (مرة واحدة) — skip = مستبعدين بسبب
function pay(app, actor, key, skip, reason) {
  const L = require(`${__hooks}/lib.js`)
  const H = prevWeek()
  if (key !== H.key) L.fail("الرواتب بتتصرف للأسبوع اللي فات بس")
  const kv = ol().kv(app, KV)
  kv.weeks = kv.weeks || {}
  if (kv.weeks[H.key]) L.fail("رواتب الأسبوع ده اتصرفت قبل كده")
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
      if (x.use > 0) {
        // نظام الرصيد: ماس المستوى اللي اتقبض بيتشال، والباقي يفضل في رصيده
        const u = new Record(tx.findCollectionByNameOrId("earnings"))
        u.set("uid", x.uid); u.set("amount", 0); u.set("kind", "dia"); u.set("src", ""); u.set("gift", "sal:" + H.key); u.set("room", "")
        u.set("agency", ""); u.set("base", -x.use); u.set("pct", H.n); u.set("avail", 0); u.set("month", H.m); u.set("cfgv", E().state(tx).v)
        tx.save(u)
      }
      total += x.host + x.agent; n++
    }
  })
  kv.weeks[H.key] = { at: now, by: ol().nameOf(app, actor), total, n, skipped: skip.length }
  ol().setKv(app, KV, kv)
  ol().audit(app, actor, "money", "صرف رواتب الماس (" + H.from + " ← " + H.to + "): " + n + " مضيف · " + total + " جنيه" + (skip.length ? " (استبعد " + skip.length + ")" : ""), "", { week: H.key, total, n, skip, reason: String(reason || "").slice(0, 120) })
  for (const x of list) {
    if (!x.ok || x.paid || skip.indexOf(x.uid) >= 0) continue
    try { require(`${__hooks}/pushlib.js`).send(app, x.uid, { title: "💎 راتبك نزل!", body: x.host + " جنيه اتضافوا لأرباحك" + (x.vip ? " + VIP" + x.vip.level : ""), url: "#/earnings", tag: "sal" }) } catch (_) {}
  }
  return { total, n }
}

module.exports = { DEFAULTS, DEFAULT_TIERS, SHOW, PER_EGP, config, saveConfig, on, week, prevWeek, canSee, shareList, shareSet, exchange, EX_UNIT, addDia, diaOf, diaFor, balOf, heldAll, daysOf, tierOf, salaryOf, progress, compute, review, pay }
