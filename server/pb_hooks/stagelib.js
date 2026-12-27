// 🎉 حفلة المسرح (اسم مؤقت): لعبة جولات جماعية بالكوينز الحقيقية. نفس هيكل مهرجان الغابة (forestlib.js) بس الرصيد هو محفظة الكوينز
// - ٨ شخصيات حوالين مسرح: ٤ كبار (big1..big4) و٤ صغيرين (small1..small4) + نتيجتين جماعيتين (big = كل الكبار، small = كل الصغيرين)
// - السيرفر هو المرجع: المواعيد من ساعة السيرفر، والنتيجة بعشوائية آمنة لحظة القفل ومستخبية لحد الكشف، ومحدش (ولا الإدارة) يحددها
// - الحالة: OPEN (رهان) ← LOCKED (اتسحبت ومستخبية) ← SETTLED (اتصرفت) — أو VOID (إيقاف ورد الكوينز)
// - كل حركة كوينز بتعدّي من gamelib.addCoins (سجل الكوينز + الجزء المدفوع) ومعاها سطر في ps_ledger بمفتاح فريد (uid, key)
//   فطلب اتبعت مرتين (النت قطع) مابيخصمش مرتين، والصرف بمفتاح win:k مرة واحدة بس
// - حماية: أقصى رهان في الجولة + أقصى خسارة صافية في اليوم لكل عضو + أي إعداد يخلّي العائد المتوقع لأي شخصية فوق ٩٩٪ مرفوض
// - الإعدادات بتتطبق من الجولة اللي بعد الحالية بس (cur/next) برقم نسخة بيتسجل في كل جولة
// - الأرقام هنا كلها بالوحدة الداخلية، وأي رقم كوينز في رسالة بيعدّي من c()
const GAME_ID = "party-stage"
const SLOTS = ["big1", "big2", "big3", "big4", "small1", "small2", "small3", "small4"]
const GROUPS = { big: ["big1", "big2", "big3", "big4"], small: ["small1", "small2", "small3", "small4"] }
const OUTCOMES = SLOTS.concat(["big", "small"])
const MULT = { big1: 10, big2: 15, big3: 25, big4: 45, small1: 5, small2: 5, small3: 5, small4: 5 }
// الأوزان من ١٠٠٠. الافتراضي: العائد المتوقع لكل شخصية حوالي ٩٧٪ (والنتايج الجماعية مقفولة لحد ما الإدارة تشغلها)
const WEIGHTS = { big1: 97, big2: 65, big3: 39, big4: 21, small1: 195, small2: 195, small3: 194, small4: 194, big: 0, small: 0 }
const NAMES = { big1: "القرد", big2: "الفيل", big3: "الباندا", big4: "التنين", small1: "القطة", small2: "الكتكوت", small3: "البومة", small4: "البطريق", big: "النجوم", small: "الصغيرين" }
const TOTAL_W = 1000, RTP_MAX = 0.99, ACT_GAP = 60, KEEP_LOG = 30
const EPOCH = 1767225600000
// الفيش وأقصى رهان في الجولة وأقصى خسارة في اليوم بالوحدة الداخلية (العضو بيشوفهم ×٣٠): ١٠ = ٣٠٠ قدامه
const DEF = { sel: 30, reveal: 5, show: 7, chips: [10, 50, 100, 500], maxRound: 5000, dayLoss: 20000, weights: WEIGHTS, mult: MULT, names: NAMES }

function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function SR() { return require(`${__hooks}/securerand.js`) }
function G() { return require(`${__hooks}/gamelib.js`) }
function cu(n) { return require(`${__hooks}/cu.js`).c(n) }
function readCfg(app) { try { return lib().readJSON(app.findRecordById("config", "stagecfg"), "data") || {} } catch (_) { return {} } }
function writeCfg(app, data) {
  let rec = null
  try { rec = app.findRecordById("config", "stagecfg") } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", "stagecfg") }
  rec.set("data", data)
  app.save(rec)
}
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d }
function cleanWeights(w) {
  if (!w || typeof w !== "object") return { ...WEIGHTS }
  const out = {}
  let s = 0
  for (const o of OUTCOMES) { const n = num(w[o], 0, TOTAL_W, -1); if (n < 0) return { ...WEIGHTS }; out[o] = n; s += n }
  if (s !== TOTAL_W || SLOTS.some((a) => out[a] < 1)) return { ...WEIGHTS }
  return out
}
function cleanMult(m) {
  if (!m || typeof m !== "object") return { ...MULT }
  const out = {}
  for (const a of SLOTS) { const n = num(m[a], 2, 200, -1); if (n < 0) return { ...MULT }; out[a] = n }
  return out
}
function cleanNames(n) {
  const out = {}
  for (const o of OUTCOMES) { const s = String((n && n[o]) || "").replace(/[<>]/g, "").trim().slice(0, 16); out[o] = s || NAMES[o] }
  return out
}
function cleanChips(c) {
  if (!Array.isArray(c)) return DEF.chips.slice()
  const out = c.map((x) => num(x, 1, 100000, 0)).filter((x) => x > 0)
  const u = Array.from(new Set(out)).sort((a, b) => a - b)
  return u.length >= 1 && u.length <= 6 ? u : DEF.chips.slice()
}
function cleanSet(s) {
  s = s || {}
  const chips = cleanChips(s.chips)
  return {
    sel: num(s.sel, 10, 60, DEF.sel), reveal: num(s.reveal, 2, 10, DEF.reveal), show: num(s.show, 3, 15, DEF.show),
    chips, maxRound: num(s.maxRound, chips[0], 10000000, DEF.maxRound), dayLoss: num(s.dayLoss, 0, 100000000, DEF.dayLoss),
    weights: cleanWeights(s.weights), mult: cleanMult(s.mult), names: cleanNames(s.names),
  }
}
function conf(app) {
  const d = readCfg(app)
  const cur = d.cur && d.cur.start ? { ...cleanSet(d.cur), start: d.cur.start, k0: d.cur.k0, v: d.cur.v | 0 || 1 } : { ...cleanSet({}), start: EPOCH, k0: 0, v: 1 }
  const next = d.next && d.next.start ? { ...cleanSet(d.next), start: d.next.start, k0: d.next.k0, v: d.next.v | 0 || cur.v + 1 } : null
  return { cur, next, paused: !!d.paused, log: Array.isArray(d.log) ? d.log : [] }
}
const active = (c, now) => (c.next && now >= c.next.start ? c.next : c.cur)
const cycle = (s) => (s.sel + s.reveal + s.show) * 1000
function slot(c, now) {
  const s = active(c, now), cy = cycle(s), i = Math.floor((now - s.start) / cy), opens = s.start + i * cy
  return { k: s.k0 + i, opens_at: opens, locks_at: opens + s.sel * 1000, reveal_at: opens + (s.sel + s.reveal) * 1000, ends_at: opens + cy, set: s }
}
const groupOf = (a) => (GROUPS.big.indexOf(a) >= 0 ? "big" : "small")
function probabilities(w) { const t = OUTCOMES.reduce((a, o) => a + w[o], 0), out = {}; OUTCOMES.forEach((o) => { out[o] = w[o] / t }); return out }
// العائد المتوقع لكل كوين على كل شخصية (١ = بيرجع نفس اللي اتراهن بيه في المتوسط)
function expected(w, m) {
  m = m || MULT
  const p = probabilities(w), out = {}
  SLOTS.forEach((a) => { out[a] = Math.round((p[a] + p[groupOf(a)]) * m[a] * 10000) / 10000 })
  return out
}
function drawFrom(u, w) {
  const t = OUTCOMES.reduce((a, o) => a + w[o], 0)
  let x = u * t
  for (const o of OUTCOMES) { if (x < w[o]) return o; x -= w[o] }
  return SLOTS[SLOTS.length - 1]
}
function matched(o) { return GROUPS[o] ? GROUPS[o].slice() : SLOTS.indexOf(o) >= 0 ? [o] : [] }
// المكسب = الرهان × المضاعف (شامل الرهان الأصلي)
function payout(alloc, o, m) {
  m = m || MULT
  const wins = {}
  let total = 0
  matched(o).forEach((a) => { const v = alloc[a] | 0; if (v > 0) { wins[a] = v * m[a]; total += wins[a] } })
  return { total, wins }
}
function gate(app, uid) {
  const admin = O().can(app, uid, "games")
  const GC = require(`${__hooks}/gamecenterlib.js`)
  const g = GC.gameCfg(GC.cfg(app), GAME_ID)
  if (!admin) {
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
  return admin
}
function logErr(app, msg) {
  try { const d = O().kv(app, "stage_log"); d.err = (d.err || []).slice(-(KEEP_LOG - 1)); d.err.push({ at: Date.now(), msg: String(msg).slice(0, 200) }); O().setKv(app, "stage_log", d) } catch (_) {}
}
const cleanKey = (k) => { const s = String(k || ""); if (!/^[A-Za-z0-9_-]{8,64}$/.test(s)) lib().fail("طلب غير صالح"); return s }

// ===== السجل =====
function coins(tx, uid) { return G().wallet(tx, uid).getInt("coins") }
function ledgerRow(app, uid, key) { try { return app.findFirstRecordByFilter("ps_ledger", "uid = {:u} && key = {:k}", { u: uid, k: key }) } catch (_) { return null } }
function ledger(tx, uid, k, kind, sl, amount, bal, key) {
  const r = new Record(tx.findCollectionByNameOrId("ps_ledger"))
  r.set("uid", uid); r.set("k", k); r.set("kind", kind); r.set("slot", sl); r.set("amount", amount); r.set("bal", bal); r.set("key", key)
  tx.save(r) // الـ unique index (uid, key) بيرفض التكرار حتى لو طلبين وصلوا مع بعض
  return r
}
// حركة كوينز + سطر في السجل في نفس الـ transaction
function move(tx, uid, k, kind, sl, amount, key) {
  const note = "حفلة المسرح #" + String(k).slice(-6)
  const bal = G().addCoins(tx, uid, amount, "stage-" + kind, note)
  ledger(tx, uid, k, kind, sl, amount, bal, key)
  return bal
}
function myBets(app, uid, k) {
  const alloc = {}
  app.findRecordsByFilter("ps_bets", "k = {:k} && uid = {:u}", "", 20, 0, { k, u: uid }).forEach((b) => { alloc[b.getString("slot")] = b.getInt("amount") })
  return alloc
}
const sum = (o) => Object.keys(o).reduce((a, k) => a + (o[k] | 0), 0)
// صافي حركة العضو النهارده (رهانات بالسالب، ومكسب/إلغاء/استرجاع بالموجب) — السالب يعني خسارة
function todayNet(app, uid) {
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  const t = new Date(C().todayStart()).toISOString().replace("T", " ")
  app.db().newQuery("SELECT COALESCE(SUM(amount), 0) AS n FROM ps_ledger WHERE uid = {:u} AND created >= {:t}").bind({ u: uid, t }).all(rows)
  return rows[0].n | 0
}

// ===== الجولات =====
function roundRec(app, k) { try { return app.findFirstRecordByFilter("ps_rounds", "k = {:k}", { k }) } catch (_) { return null } }
function ensureRound(tx, sl) {
  const r = roundRec(tx, sl.k)
  if (r) return r
  const n = new Record(tx.findCollectionByNameOrId("ps_rounds"))
  n.set("k", sl.k); n.set("status", "OPEN"); n.set("opens_at", sl.opens_at); n.set("locks_at", sl.locks_at); n.set("reveal_at", sl.reveal_at); n.set("ends_at", sl.ends_at)
  n.set("config_version", sl.set.v); n.set("weights", sl.set.weights); n.set("mult", sl.set.mult); n.set("players", 0); n.set("staked", 0); n.set("paid", 0)
  tx.save(n)
  return n
}
function lockRound(tx, r) {
  if (r.getString("result")) return
  const w = cleanWeights(lib().readJSON(r, "weights"))
  r.set("result", drawFrom(SR().random(), w)); r.set("status", "LOCKED")
  tx.save(r)
}
function settleRound(tx, r) {
  const st = r.getString("status")
  if (st === "SETTLED" || st === "VOID") return
  lockRound(tx, r)
  const k = r.getInt("k"), res = r.getString("result"), m = cleanMult(lib().readJSON(r, "mult"))
  const by = {}
  tx.findRecordsByFilter("ps_bets", "k = {:k}", "", 100000, 0, { k }).forEach((b) => { const u = b.getString("uid"); (by[u] = by[u] || {})[b.getString("slot")] = b.getInt("amount") })
  let staked = 0, paid = 0
  const top = []
  for (const uid in by) {
    staked += sum(by[uid])
    const p = payout(by[uid], res, m)
    if (p.total > 0 && !ledgerRow(tx, uid, "win:" + k)) {
      move(tx, uid, k, "win", res, p.total, "win:" + k)
      paid += p.total
      top.push({ u: uid, n: p.total })
    }
  }
  top.sort((a, b) => b.n - a.n)
  r.set("top", top.slice(0, 3).map((x) => {
    let name = "", avatar = ""
    try { const u = tx.findRecordById("users", x.u); name = u.getString("name").slice(0, 24); avatar = u.getString("avatar") } catch (_) {}
    return { u: x.u, name, avatar, n: x.n }
  }))
  r.set("status", "SETTLED"); r.set("players", Object.keys(by).length); r.set("staked", staked); r.set("paid", paid)
  tx.save(r)
}
function voidRound(tx, r, why) {
  const st = r.getString("status")
  if (st === "SETTLED" || st === "VOID") return 0
  const k = r.getInt("k"), by = {}
  tx.findRecordsByFilter("ps_bets", "k = {:k}", "", 100000, 0, { k }).forEach((b) => { const u = b.getString("uid"); by[u] = (by[u] || 0) + b.getInt("amount") })
  let back = 0
  for (const uid in by) {
    if (by[uid] <= 0 || ledgerRow(tx, uid, "refund:" + k)) continue
    move(tx, uid, k, "refund", "", by[uid], "refund:" + k)
    back += by[uid]
  }
  r.set("status", "VOID"); r.set("result", ""); r.set("players", Object.keys(by).length); r.set("staked", back); r.set("note", String(why || "").slice(0, 200))
  tx.save(r)
  return Object.keys(by).length
}
function tick(app, now) {
  const c = conf(app)
  try {
    const due = app.findRecordsByFilter("ps_rounds", "(status = 'OPEN' || status = 'LOCKED') && locks_at <= {:n}", "k", 50, 0, { n: now })
    due.forEach((r) => {
      app.runInTransaction((tx) => {
        const x = tx.findRecordById("ps_rounds", r.id)
        if (now >= x.getInt("reveal_at")) settleRound(tx, x)
        else lockRound(tx, x)
      })
    })
  } catch (err) { logErr(app, "tick: " + err) }
  return c
}

// ===== واجهة العضو =====
function view(r, now) {
  if (!r) return null
  const shown = now >= r.getInt("reveal_at") && r.getString("status") !== "VOID"
  return {
    round_id: r.getInt("k"), status: r.getString("status") === "LOCKED" && shown ? "REVEALED" : r.getString("status"),
    opens_at: r.getInt("opens_at"), locks_at: r.getInt("locks_at"), reveal_at: r.getInt("reveal_at"), ends_at: r.getInt("ends_at"),
    config_version: r.getInt("config_version"), result: shown ? r.getString("result") : null, note: r.getString("note"),
    top: shown ? lib().readJSON(r, "top") || [] : [],
  }
}
function lastResults(app, now) {
  return app.findRecordsByFilter("ps_rounds", "status = 'SETTLED' && reveal_at <= {:n}", "-k", 20, 0, { n: now }).map((r) => ({ k: r.getInt("k"), r: r.getString("result") }))
}
// شريط فوق: آخر عضو حقيقي كسب (من آخر جولات اتسوّت)
function ticker(app, now) {
  const rows = app.findRecordsByFilter("ps_rounds", "status = 'SETTLED' && paid > 0 && reveal_at <= {:n}", "-k", 1, 0, { n: now })
  if (!rows.length) return null
  const t = (lib().readJSON(rows[0], "top") || [])[0]
  return t ? { name: t.name || "عضو", n: t.n, r: rows[0].getString("result") } : null
}
function snapshot(app, uid, now) {
  const c = tick(app, now), sl = slot(c, now)
  let r = null
  if (!c.paused) app.runInTransaction((tx) => { r = ensureRound(tx, sl) })
  const cur = r ? view(r, now) : null
  const alloc = r ? myBets(app, uid, sl.k) : {}
  let mine = null
  if (cur && cur.result) { const win = ledgerRow(app, uid, "win:" + cur.round_id); mine = { staked: sum(alloc), won: win ? win.getInt("amount") : 0 } }
  if (cur && cur.status === "VOID") mine = { staked: sum(alloc), refunded: !!ledgerRow(app, uid, "refund:" + cur.round_id) }
  const s = sl.set
  let bal = 0
  try { bal = app.findRecordById("wallets", uid).getInt("coins") } catch (_) {}
  const net = todayNet(app, uid)
  return {
    now, paused: c.paused, round: cur, alloc, mine,
    wallet: { coins: bal, dayLoss: s.dayLoss, lostToday: Math.max(0, -net) },
    last: lastResults(app, now), ticker: ticker(app, now),
    cfg: { slots: SLOTS, groups: GROUPS, outcomes: OUTCOMES, mult: s.mult, names: s.names, chips: s.chips, maxRound: s.maxRound, weights: s.weights, probs: probabilities(s.weights), expected: expected(s.weights, s.mult), sel: s.sel, reveal: s.reveal, show: s.show, v: s.v, next: c.next && now < c.next.start ? { k: c.next.k0, v: c.next.v } : null },
  }
}
function rate(uid, now) {
  const rk = "psrl:" + uid, last = Number($app.store().get(rk) || 0)
  if (now - last < ACT_GAP) lib().fail("بالراحة شوية 🙂")
  $app.store().set(rk, String(now))
}
function bet(app, me, body, now) {
  const uid = me.id, sl0 = String(body.slot || ""), chip = Number(body.chip), key = cleanKey(body.key)
  if (SLOTS.indexOf(sl0) < 0) lib().fail("اختار شخصية")
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, coins: dup.getInt("bal"), alloc: myBets(app, uid, dup.getInt("k")) } // نفس الطلب اتبعت تاني: مفيش خصم تاني
  rate(uid, now)
  const c = tick(app, now)
  if (c.paused) lib().fail("الجولات واقفة دلوقتي")
  const sl = slot(c, now), s = sl.set
  if (!Number.isSafeInteger(chip) || s.chips.indexOf(chip) < 0) lib().fail("القيمة دي مش متاحة")
  if (body.k != null && Number(body.k) !== sl.k) lib().fail("الجولة دي خلصت")
  if (now >= sl.locks_at) lib().fail("الرهان قفل، استنى الجولة الجاية")
  let out
  app.runInTransaction((tx) => {
    const r = ensureRound(tx, sl)
    if (r.getString("status") !== "OPEN" || Date.now() >= r.getInt("locks_at")) lib().fail("الرهان قفل، استنى الجولة الجاية")
    if (coins(tx, uid) < chip) lib().fail("رصيدك مش كفاية")
    const alloc = myBets(tx, uid, sl.k)
    if (sum(alloc) + chip > s.maxRound) lib().fail("وصلت لأقصى رهان في الجولة (" + cu(s.maxRound) + " كوينز)")
    if (s.dayLoss > 0 && -todayNet(tx, uid) + chip > s.dayLoss) lib().fail("وصلت لحد الخسارة النهارده (" + cu(s.dayLoss) + " كوينز). ارجع بكرة 💛")
    let b = null
    try { b = tx.findFirstRecordByFilter("ps_bets", "k = {:k} && uid = {:u} && slot = {:a}", { k: sl.k, u: uid, a: sl0 }) } catch (_) {}
    if (!b) { b = new Record(tx.findCollectionByNameOrId("ps_bets")); b.set("k", sl.k); b.set("uid", uid); b.set("slot", sl0); b.set("amount", 0) }
    b.set("amount", b.getInt("amount") + chip); tx.save(b)
    const bal = move(tx, uid, sl.k, "bet", sl0, -chip, key)
    alloc[sl0] = (alloc[sl0] | 0) + chip
    out = { k: sl.k, coins: bal, alloc }
  })
  return out
}
function cancel(app, me, body, now) {
  const uid = me.id, key = cleanKey(body.key)
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, coins: dup.getInt("bal"), back: dup.getInt("amount"), alloc: {} }
  rate(uid, now)
  const c = tick(app, now), sl = slot(c, now)
  if (body.k != null && Number(body.k) !== sl.k) lib().fail("الجولة دي خلصت")
  if (now >= sl.locks_at) lib().fail("الجولة اتقفلت، مينفعش تلغي")
  let out
  app.runInTransaction((tx) => {
    const r = roundRec(tx, sl.k)
    if (!r || r.getString("status") !== "OPEN" || Date.now() >= r.getInt("locks_at")) lib().fail("الجولة اتقفلت، مينفعش تلغي")
    const rows = tx.findRecordsByFilter("ps_bets", "k = {:k} && uid = {:u}", "", 20, 0, { k: sl.k, u: uid })
    const back = rows.reduce((a, b) => a + b.getInt("amount"), 0)
    if (back <= 0) lib().fail("مفيش رهان تلغيه")
    rows.forEach((b) => tx.delete(b))
    const bal = move(tx, uid, sl.k, "cancel", "", back, key)
    out = { k: sl.k, coins: bal, back, alloc: {} }
  })
  return out
}
function history(app, uid) {
  const rows = app.findRecordsByFilter("ps_ledger", "uid = {:u}", "-created", 40, 0, { u: uid })
  return rows.map((r) => ({ k: r.getInt("k"), kind: r.getString("kind"), slot: r.getString("slot"), amount: r.getInt("amount"), bal: r.getInt("bal"), at: r.getString("created") }))
}

// ===== الإدارة (مفيش أي أداة تحدد نتيجة جولة أو تعدّل رصيد عضو) =====
function admin(app) {
  const c = conf(app), now = Date.now(), sl = slot(c, now), L = O().kv(app, "stage_log")
  const days = {}
  app.findRecordsByFilter("ps_rounds", "created >= {:d}", "-k", 20000, 0, { d: new Date(now - 14 * 86400000).toISOString().replace("T", " ") }).forEach((r) => {
    const d = C().dateStr(r.getInt("opens_at")), x = days[d] || (days[d] = { day: d, rounds: 0, played: 0, players: 0, staked: 0, paid: 0, void: 0 })
    x.rounds++; if (r.getString("status") === "VOID") x.void++
    if (r.getInt("players") > 0 && r.getString("status") !== "VOID") { x.played++; x.players += r.getInt("players"); x.staked += r.getInt("staked"); x.paid += r.getInt("paid") }
  })
  const r = roundRec(app, sl.k)
  return {
    cur: c.cur, next: c.next && now < c.next.start ? c.next : null, paused: c.paused, outcomes: OUTCOMES, slots: SLOTS, groups: GROUPS, total: TOTAL_W, rtpMax: RTP_MAX,
    round: { k: sl.k, status: r ? r.getString("status") : "OPEN", bets: app.countRecords("ps_bets", $dbx.exp("k = {:k}", { k: sl.k })) },
    probs: probabilities(sl.set.weights), expected: expected(sl.set.weights, sl.set.mult),
    stats: Object.keys(days).sort().reverse().map((k) => days[k]),
    err: (L.err || []).slice().reverse(), log: c.log.slice().reverse(),
  }
}
function pushLog(d, entry) { d.log = (Array.isArray(d.log) ? d.log : []).concat([entry]).slice(-KEEP_LOG) }
// بيرجّع رسالة لو الإعداد مش مقبول (أوزان أو مضاعفات أو عائد فوق الحد)
function invalid(b) {
  if (b.weights) {
    const w = cleanWeights(b.weights)
    if (OUTCOMES.some((o) => w[o] !== Number(b.weights[o]))) return "الأوزان لازم تكون أرقام صحيحة مجموعها " + TOTAL_W + " وكل شخصية ١ على الأقل"
  }
  if (b.mult) {
    const m = cleanMult(b.mult)
    if (SLOTS.some((a) => m[a] !== Number(b.mult[a]))) return "المضاعفات لازم تكون أرقام صحيحة من ٢ لـ ٢٠٠"
  }
  return ""
}
function adminSave(app, uid, b) {
  b = b || {}
  const now = Date.now(), d = readCfg(app), c = conf(app)
  if (typeof b.paused === "boolean" && b.paused !== c.paused) {
    let n = 0
    if (b.paused) {
      const open = app.findRecordsByFilter("ps_rounds", "status = 'OPEN' || status = 'LOCKED'", "k", 100, 0)
      open.forEach((r) => app.runInTransaction((tx) => { n += voidRound(tx, tx.findRecordById("ps_rounds", r.id), "إيقاف من الإدارة") }))
    }
    d.paused = b.paused
    pushLog(d, { at: now, by: uid, what: b.paused ? "إيقاف الجولات (رد الكوينز لـ " + n + " عضو)" : "تشغيل الجولات" })
    writeCfg(app, d)
    O().audit(app, uid, "games", "حفلة المسرح: " + (b.paused ? "إيقاف" : "تشغيل"), GAME_ID, { refunded: n })
    return admin(app)
  }
  if (!b.set) return admin(app)
  const bad = invalid(b.set)
  if (bad) lib().fail(bad)
  const sl = slot(c, now), base = active(c, now)
  const n = cleanSet({ ...base, ...b.set, weights: b.set.weights || base.weights, mult: b.set.mult || base.mult, names: b.set.names || base.names, chips: b.set.chips || base.chips })
  const ex = expected(n.weights, n.mult)
  const over = SLOTS.filter((a) => ex[a] > RTP_MAX)
  if (over.length) lib().fail("العائد المتوقع على " + over.map((a) => n.names[a]).join("، ") + " فوق " + Math.round(RTP_MAX * 100) + "٪، يعني اللعبة هتخسر. قلّل الوزن أو المضاعف")
  const next = { ...n, start: sl.ends_at, k0: sl.k + 1, v: Math.max(base.v, c.next ? c.next.v : 0) + 1 }
  d.cur = base; d.next = next
  const strip = (s) => { const o = { ...s }; delete o.start; delete o.k0; return o }
  pushLog(d, { at: now, by: uid, what: "إعدادات النسخة " + next.v + " من الجولة #" + next.k0 })
  writeCfg(app, d)
  O().audit(app, uid, "games", "حفلة المسرح: الإعدادات (نسخة " + next.v + " من الجولة " + next.k0 + ")", GAME_ID, { previous: strip(base), current: strip(next) })
  return admin(app)
}

function route(e, fn) {
  const me = e.auth
  if (me.getBool("guest")) lib().forbid("سجّل حسابك الأول علشان تلعب")
  if (lib().appBanned(e.app, me.id)) lib().forbid("حسابك محظور")
  gate(e.app, me.id)
  const fns = { bet, cancel }
  try { return e.json(200, fns[fn](e.app, me, e.requestInfo().body || {}, Date.now())) } catch (err) {
    if (err && err.status === 403) throw err
    if (!(err && err.status)) logErr(e.app, fn + ": " + err)
    lib().fail(String((err && err.message) || err))
  }
}

module.exports = { route, GAME_ID, SLOTS, GROUPS, OUTCOMES, MULT, WEIGHTS, NAMES, TOTAL_W, RTP_MAX, DEF, cleanSet, cleanWeights, cleanMult, conf, slot, probabilities, expected, drawFrom, matched, payout, gate, logErr, tick, snapshot, bet, cancel, history, admin, adminSave, invalid }
