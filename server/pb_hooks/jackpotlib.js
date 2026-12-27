// ⚡ جاكبوت هدايا الحظ + شريط مكاسب الحظ
// - كل هدية حظ بتحط ٢٪ من تمنها في جاكبوت «كل فترة» و١٪ في الجاكبوت اليومي (من حساب السيستم، مش زيادة على اللي بعت)
// - لما الجولة تخلص: أعلى ٥ بعتوا هدايا حظ (١٠٠ عملة على الأقل) بياخدوا ٤٠/٢٥/١٥/١٢/٨٪ كوينز حظ مقفولة
// - محدش وصل للحد الأدنى؟ الفلوس بتترحّل للجولة الجاية
// - الأدمن بيتحكم في المدة والميعاد (وفيه وضع عشوائي محدش يعرف فيه ميعاد الصرف)، والتغيير بيشتغل من الجولة الجاية
const C = require(`${__hooks}/cairo.js`)
const SR = require(`${__hooks}/securerand.js`)
const KINDS = ["h", "d"]
const CUT = { h: 0.02, d: 0.01 }
const SPLIT = [0.4, 0.25, 0.15, 0.12, 0.08]
const MIN_AMT = 100
const MINS = [30, 60, 120, 180]
const GAP = 5 * 60000 // أقل مدة لأي جولة
const HOUR = 3600000
const DEF = { h: { on: true, mins: 60, rnd: true }, d: { on: true, hour: 0, rnd: true } }
const NAMES = { h: "جاكبوت الحظ", d: "الجاكبوت اليومي" }

function readCfg(app) {
  let d = {}
  try { d = require(`${__hooks}/lib.js`).readJSON(app.findRecordById("config", "jackpot"), "data") || {} } catch (_) {}
  const h = Object.assign({}, DEF.h, d.h || {}), dd = Object.assign({}, DEF.d, d.d || {})
  return { h, d: dd, carry: Object.assign({ h: 0, d: 0 }, d.carry || {}), log: Array.isArray(d.log) ? d.log : [] }
}
function writeCfg(app, c) {
  let rec = null
  try { rec = app.findRecordById("config", "jackpot") } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", "jackpot") }
  rec.set("data", c)
  app.save(rec)
}
function label(kind, k) {
  if (kind === "h") return (k.on ? "شغال" : "واقف") + " · كل " + (k.mins >= 60 ? k.mins / 60 + " ساعة" : k.mins + " دقيقة") + (k.rnd ? " · عشوائي" : "")
  return (k.on ? "شغال" : "واقف") + (k.rnd ? " · ميعاد عشوائي" : " · الساعة " + k.hour)
}
// الأدمن بيغيّر الإعدادات (بتتسجل مين غيّر وإمتى)
function setCfg(app, uid, name, body) {
  const c = readCfg(app)
  const before = { h: label("h", c.h), d: label("d", c.d) }
  const b = body || {}
  if (b.h) {
    if (b.h.on != null) c.h.on = !!b.h.on
    if (b.h.rnd != null) c.h.rnd = !!b.h.rnd
    if (b.h.mins != null) {
      const m = parseInt(b.h.mins, 10)
      if (MINS.indexOf(m) < 0) throw new Error("المدة لازم تكون 30 دقيقة أو ساعة أو ساعتين أو 3 ساعات")
      c.h.mins = m
    }
  }
  if (b.d) {
    if (b.d.on != null) c.d.on = !!b.d.on
    if (b.d.rnd != null) c.d.rnd = !!b.d.rnd
    if (b.d.hour != null) {
      const hr = parseInt(b.d.hour, 10)
      if (!(hr >= 0 && hr <= 23)) throw new Error("الساعة من 0 لـ 23")
      c.d.hour = hr
    }
  }
  const after = { h: label("h", c.h), d: label("d", c.d) }
  const ch = []
  if (after.h !== before.h) ch.push("كل فترة: " + after.h)
  if (after.d !== before.d) ch.push("اليومي: " + after.d)
  if (ch.length) c.log = [{ at: Date.now(), by: uid, name: String(name || "").slice(0, 40), ch: ch.join(" — ") }].concat(c.log).slice(0, 30)
  writeCfg(app, c)
  return c
}

// ميعاد صرف الجولة الجديدة
function planEnd(kind, k, now) {
  if (kind === "h") {
    const span = k.mins * 60000
    if (k.rnd) return Math.floor(now + GAP + SR.random() * (span - GAP))
    const ds = C.todayStart(now)
    let end = ds + Math.ceil((now - ds + 1) / span) * span
    if (end - now < GAP) end += span
    return end
  }
  if (k.rnd) return Math.floor(now + HOUR + SR.random() * 23 * HOUR)
  let end = C.todayStart(now) + k.hour * HOUR
  if (end - now < HOUR) end = C.todayStart(now + C.DAY) + k.hour * HOUR
  return end
}

function openRound(app, kind) {
  try { return app.findFirstRecordByFilter("jackpots", "status = 'open' && kind = {:k}", { k: kind }) } catch (_) { return null }
}
// الجولات المفتوحة لازم تكون موجودة طول ما الجاكبوت شغال
function ensure(app, now) {
  const c = readCfg(app)
  let changed = false
  for (const kind of KINDS) {
    if (!c[kind].on || openRound(app, kind)) continue
    const r = new Record(app.findCollectionByNameOrId("jackpots"))
    r.set("kind", kind); r.set("start", now); r.set("end", planEnd(kind, c[kind], now))
    r.set("pool", c.carry[kind] || 0); r.set("status", "open")
    r.set("mins", kind === "h" ? c.h.mins : 1440); r.set("rnd", !!c[kind].rnd); r.set("winners", [])
    app.save(r)
    if (c.carry[kind]) { c.carry[kind] = 0; changed = true }
  }
  if (changed) writeCfg(app, Object.assign(readCfg(app), { carry: c.carry }))
}

// جوه transaction الهدية: نسبة الجاكبوت + مساهمة العضو
function accrue(tx, uid, name, price) {
  if (!(price > 0)) return
  for (const kind of KINDS) {
    const r = openRound(tx, kind)
    if (!r) continue
    r.set("pool", r.getFloat("pool") + price * CUT[kind])
    tx.save(r)
    let bet = null
    try { bet = tx.findFirstRecordByFilter("jackpot_bets", "jp = {:j} && uid = {:u}", { j: r.id, u: uid }) } catch (_) {}
    if (!bet) {
      bet = new Record(tx.findCollectionByNameOrId("jackpot_bets"))
      bet.set("jp", r.id); bet.set("uid", uid); bet.set("amt", 0)
    }
    bet.set("name", String(name || "").slice(0, 60))
    bet.set("amt", bet.getInt("amt") + Math.floor(price))
    tx.save(bet)
  }
}

function top(app, jp, n) {
  const rows = arrayOf(new DynamicModel({ uid: "", name: "", amt: 0 }))
  app.db().newQuery("SELECT uid, name, amt FROM jackpot_bets WHERE jp = {:j} ORDER BY amt DESC, created ASC LIMIT " + (n || 5)).bind({ j: jp }).all(rows)
  return rows.map((r) => ({ uid: r.uid, name: r.name, amt: r.amt }))
}
// اللي بعت مجهول: اسمه بيظهر «مجهول» ومن غير الـ id
const ANON = "مجهول 🎭"
function pub(x) { return x.name === ANON ? Object.assign({}, x, { uid: "" }) : x
}

// صرف جولة خلصت
function payout(app, round) {
  const lib = require(`${__hooks}/lib.js`)
  const LK = require(`${__hooks}/lucklib.js`)
  const kind = round.getString("kind")
  const won = []
  let carry = 0
  app.runInTransaction((tx) => {
    const r = tx.findRecordById("jackpots", round.id)
    if (r.getString("status") !== "open") return
    const pool = r.getFloat("pool")
    const cands = top(tx, r.id, 20).filter((x) => x.amt >= MIN_AMT && !lib.appBanned(tx, x.uid)).slice(0, SPLIT.length)
    let paid = 0
    const col = tx.findCollectionByNameOrId("luck_feed")
    cands.forEach((x, i) => {
      const amount = Math.floor(pool * SPLIT[i])
      if (amount <= 0) return
      LK.winGame(tx, x.uid, amount, "مكسب الجاكبوت")
      paid += amount
      const w = new Record(col)
      w.set("jp", r.id); w.set("kind", kind); w.set("uid", pub(x).uid); w.set("name", x.name); w.set("rank", i + 1); w.set("amount", amount)
      tx.save(w)
      won.push({ uid: x.uid, name: x.name, rank: i + 1, amount, amt: x.amt })
    })
    carry = Math.max(0, pool - paid)
    r.set("status", "paid"); r.set("winners", won)
    tx.save(r)
  })
  if (carry > 0) {
    const c = readCfg(app)
    c.carry[kind] = (c.carry[kind] || 0) + carry
    writeCfg(app, c)
  }
  // إشعار للكسبانين
  const push = require(`${__hooks}/pushlib.js`)
  let ncol = null
  try { ncol = app.findCollectionByNameOrId("notifications") } catch (_) {}
  for (const w of won) {
    const text = "⚡ كسبت " + require(`${__hooks}/cu.js`).c(w.amount) + " كوينز حظ من " + NAMES[kind] + " (المركز " + w.rank + ")"
    try {
      const x = new Record(ncol)
      x.set("owner", w.uid); x.set("type", "jackpot"); x.set("from", "kemetbot"); x.set("fromName", "كيمت")
      x.set("text", text); x.set("roomId", ""); x.set("roomName", ""); x.set("msgId", round.id); x.set("emoji", "⚡")
      app.save(x)
    } catch (_) {}
    try { push.send(app, w.uid, { title: "⚡ " + NAMES[kind], body: text, url: "#/me", tag: "jackpot" + round.id }) } catch (_) {}
  }
  return won
}

// 📣 شريط مكاسب الحظ للكل (هدية محظوظة ×5 أو أكتر، أو مكسب كبير في لعبة حظ)
const FEED_LG_X = 5
const FEED_GAME_WIN = 2000, FEED_GAME_X = 5
function feed(app, f) {
  try {
    const r = new Record(app.findCollectionByNameOrId("luck_feed"))
    for (const k of ["kind", "uid", "name", "room", "gift", "game", "x", "amount"]) if (f[k] != null) r.set(k, f[k])
    app.save(r)
  } catch (err) { console.log("luck feed: " + err) }
}

// الكرون كل دقيقة
function tick(app) {
  const now = Date.now()
  const rows = arrayOf(new DynamicModel({ id: "" }))
  app.db().newQuery("SELECT id FROM jackpots WHERE status = 'open' AND end <= {:t}").bind({ t: now }).all(rows)
  for (const row of rows) {
    try { payout(app, app.findRecordById("jackpots", row.id)) } catch (err) { console.log("jackpot payout: " + err) }
  }
  ensure(app, now)
  return rows.length
}

// اللي بيشوفه العضو (ميعاد الصرف العشوائي مابيطلعش)
function state(app, uid) {
  const c = readCfg(app)
  const out = { min: MIN_AMT, split: SPLIT }
  for (const kind of KINDS) {
    const r = openRound(app, kind)
    if (!r) { out[kind] = { on: !!c[kind].on, pool: Math.floor(c.carry[kind] || 0), top: [], mine: 0 }; continue }
    let mine = 0
    try { mine = app.findFirstRecordByFilter("jackpot_bets", "jp = {:j} && uid = {:u}", { j: r.id, u: uid }).getInt("amt") } catch (_) {}
    out[kind] = { on: !!c[kind].on, id: r.id, pool: Math.floor(r.getFloat("pool")), rnd: r.getBool("rnd"), end: r.getBool("rnd") ? 0 : r.getInt("end"), top: top(app, r.id, 5).map(pub), mine }
  }
  const rows = arrayOf(new DynamicModel({ kind: "", uid: "", name: "", rank: 0, amount: 0, created: "" }))
  app.db().newQuery("SELECT kind, uid, name, rank, amount, created FROM luck_feed WHERE kind IN ('h', 'd') ORDER BY created DESC LIMIT 10").all(rows)
  out.last = rows.map((r) => ({ kind: r.kind, uid: r.uid, name: r.name, rank: r.rank, amount: r.amount, at: r.created }))
  return out
}

module.exports = { ANON, FEED_LG_X, FEED_GAME_WIN, FEED_GAME_X, feed, KINDS, CUT, SPLIT, MIN_AMT, MINS, DEF, readCfg, setCfg, planEnd, ensure, accrue, top, payout, tick, state }
