// 🍉 فروت 77 — عجلة فواكه ترفيهية بكوينز مجانية معزولة (جداول f7_*). مفيش أي علاقة بمحفظة الشات ولا الكوينز اللي بتتشحن ولا الهدايا
// - السيرفر هو المرجع: المواعيد من ساعة السيرفر، والقطاع الكسبان بيتسحب بعشوائية آمنة أول ما الجولة تتعمل (قبل أي اختيار)
//   وبيتنشر التزام sha256(k:sector:salt) من الأول، والقطاع والملح بيبانوا بعد reveal_at فأي حد يقدر يتأكد إن النتيجة ماتغيرتش
// - الحالة: OPEN ← LOCKED ← REVEALED/SETTLED — أو VOID (إيقاف ورد القيم)
// - النتيجة مش بتعتمد على رصيد أو حساب أو اختيارات أي حد، ومفيش أي أداة إدارة لتحديد نتيجة أو تعديل فردي
// - الإعدادات (المدد والأوزان والتجديد) بتتطبق من الجولة اللي بعد الحالية بس، ورقم النسخة بيتسجل في كل جولة
const GAME_ID = "fruit-77"
// ٨ فواكه حوالين الشبكة ٣×٣ (العداد في النص)، بالترتيب مع عقارب الساعة من فوق شمال — لازم يطابق ترتيب الواجهة
const SYMBOLS = ["lemon", "raspberry", "kiwi", "plum", "strawberry", "banana", "melon", "cherry"]
const MULT = { lemon: 5, raspberry: 5, kiwi: 5, plum: 5, strawberry: 10, banana: 10, melon: 20, cherry: 40 }
const SECTORS = SYMBOLS.slice()
// الأوزان بنسبة عكس المضاعف: العائد المتوقع لكل رمز = ٤٠ ÷ ٤٣ ≈ ٩٣٪ (والإدارة تقدر تغيّرها من اللوحة)
const WEIGHTS = [8, 8, 8, 8, 4, 4, 2, 1]
// جولات اتعملت قبل التحديث (٩ قطاعات: 77 + برقوق + بطيخ) بتتصرف بمضاعفاتها القديمة
const LEGACY_MULT = { plum: 2, melon: 2, seven: 8 }
const CHIPS = [100, 500, 1000, 5000]
const START = 10000, REFILL_BELOW = 100, MAX_ROUND = 500000, ACT_GAP = 60, KEEP_LOG = 30
const EPOCH = 1767225600000
const DEF = { sel: 12, spin: 4, show: 5, refillDay: 20, weights: WEIGHTS }

function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function SR() { return require(`${__hooks}/securerand.js`) }
function readCfg(app) { try { return lib().readJSON(app.findRecordById("config", "fruit77cfg"), "data") || {} } catch (_) { return {} } }
function writeCfg(app, data) {
  let rec = null
  try { rec = app.findRecordById("config", "fruit77cfg") } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", "fruit77cfg") }
  rec.set("data", data)
  app.save(rec)
}
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d }
// ٨ أوزان صحيحة (٠–١٠٠)، مجموعها أكبر من صفر، وكل رمز ليه وزن
function cleanWeights(w) {
  if (!Array.isArray(w) || w.length !== SECTORS.length) return WEIGHTS.slice()
  const out = w.map((x) => num(x, 0, 100, -1))
  if (out.some((x) => x < 0) || out.reduce((a, b) => a + b, 0) <= 0) return WEIGHTS.slice()
  if (SYMBOLS.some((s) => !out.some((x, i) => x > 0 && SECTORS[i] === s))) return WEIGHTS.slice()
  return out
}
function cleanSet(s) {
  s = s || {}
  return { sel: num(s.sel, 8, 60, DEF.sel), spin: num(s.spin, 3, 10, DEF.spin), show: num(s.show, 3, 15, DEF.show), refillDay: num(s.refillDay, 0, 200, DEF.refillDay), weights: cleanWeights(s.weights) }
}
function conf(app) {
  const d = readCfg(app)
  const cur = d.cur && d.cur.start ? { ...cleanSet(d.cur), start: d.cur.start, k0: d.cur.k0, v: d.cur.v | 0 || 1 } : { ...cleanSet({}), start: EPOCH, k0: 0, v: 1 }
  const next = d.next && d.next.start ? { ...cleanSet(d.next), start: d.next.start, k0: d.next.k0, v: d.next.v | 0 || cur.v + 1 } : null
  return { cur, next, paused: !!d.paused, log: Array.isArray(d.log) ? d.log : [] }
}
const active = (c, now) => (c.next && now >= c.next.start ? c.next : c.cur)
const cycle = (s) => (s.sel + s.spin + s.show) * 1000
function slot(c, now) {
  const s = active(c, now), cy = cycle(s), i = Math.floor((now - s.start) / cy), opens = s.start + i * cy
  return { k: s.k0 + i, opens_at: opens, locks_at: opens + s.sel * 1000, reveal_at: opens + (s.sel + s.spin) * 1000, ends_at: opens + cy, set: s }
}
function probabilities(w) { const t = w.reduce((a, b) => a + b, 0), out = {}; SYMBOLS.forEach((s) => { out[s] = 0 }); SECTORS.forEach((s, i) => { out[s] += w[i] / t }); return out }
function expected(w) { const p = probabilities(w), out = {}; SYMBOLS.forEach((s) => { out[s] = Math.round(p[s] * MULT[s] * 1000) / 1000 }); return out }
function drawSector(u, w) {
  const t = w.reduce((a, b) => a + b, 0)
  let x = u * t
  for (let i = 0; i < w.length; i++) { if (x < w[i]) return i; x -= w[i] }
  return w.length - 1
}
function payout(alloc, symbol, legacy) { const m = (legacy ? LEGACY_MULT : MULT)[symbol] | 0, v = alloc[symbol] | 0; return v > 0 && m > 0 ? v * m : 0 }
const commitOf = (k, sector, salt) => $security.sha256(k + ":" + sector + ":" + salt)
function gate(app, uid) {
  const admin = O().can(app, uid, "games")
  const G = require(`${__hooks}/gamecenterlib.js`)
  const g = G.gameCfg(G.cfg(app), GAME_ID)
  if (!admin) {
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
  return admin
}
function logErr(app, msg) {
  try { const d = O().kv(app, "f77_log"); d.err = (d.err || []).slice(-(KEEP_LOG - 1)); d.err.push({ at: Date.now(), msg: String(msg).slice(0, 200) }); O().setKv(app, "f77_log", d) } catch (_) {}
}
const cleanKey = (k) => { const s = String(k || ""); if (!/^[A-Za-z0-9_-]{8,64}$/.test(s)) lib().fail("طلب غير صالح"); return s }
const sum = (o) => Object.keys(o).reduce((a, k) => a + (o[k] | 0), 0)

// ===== المحفظة والسجل =====
function wallet(tx, uid) {
  try { return tx.findRecordById("f7_wallets", uid) } catch (_) {}
  const w = new Record(tx.findCollectionByNameOrId("f7_wallets"))
  w.set("id", uid); w.set("balance", START); w.set("refills", 0); w.set("refillDay", "")
  tx.save(w)
  ledger(tx, uid, 0, "grant", "", START, START, "grant")
  return w
}
function ledgerRow(app, uid, key) { try { return app.findFirstRecordByFilter("f7_ledger", "uid = {:u} && key = {:k}", { u: uid, k: key }) } catch (_) { return null } }
function ledger(tx, uid, k, kind, symbol, amount, bal, key) {
  const r = new Record(tx.findCollectionByNameOrId("f7_ledger"))
  r.set("uid", uid); r.set("k", k); r.set("kind", kind); r.set("symbol", symbol); r.set("amount", amount); r.set("bal", bal); r.set("key", key)
  tx.save(r) // الـ unique index (uid, key) بيرفض أي تكرار حتى لو طلبين وصلوا مع بعض
  return r
}
function betsOf(app, uid, k) {
  const alloc = {}
  app.findRecordsByFilter("f7_bets", "k = {:k} && uid = {:u}", "", 10, 0, { k, u: uid }).forEach((b) => { alloc[b.getString("symbol")] = b.getInt("amount") })
  return alloc
}
// آخر جولة قبل k شاركت فيها (لـ «كرر»)
function prevBets(app, uid, k) {
  const last = app.findRecordsByFilter("f7_bets", "uid = {:u} && k < {:k} && amount > 0", "-k", 1, 0, { u: uid, k })
  return last.length ? betsOf(app, uid, last[0].getInt("k")) : {}
}

// ===== الجولات =====
function roundRec(app, k) { try { return app.findFirstRecordByFilter("f7_rounds", "k = {:k}", { k }) } catch (_) { return null } }
function ensureRound(tx, sl) {
  const r = roundRec(tx, sl.k)
  if (r) return r
  const n = new Record(tx.findCollectionByNameOrId("f7_rounds"))
  // القطاع بيتسحب هنا (قبل أي اختيار) بالأوزان المثبتة في الجولة، والالتزام بيتنشر، والقطاع نفسه مستخبي لحد reveal_at
  const sector = drawSector(SR().random(), sl.set.weights), salt = $security.randomString(24)
  n.set("k", sl.k); n.set("status", "OPEN"); n.set("opens_at", sl.opens_at); n.set("locks_at", sl.locks_at); n.set("reveal_at", sl.reveal_at); n.set("ends_at", sl.ends_at)
  n.set("config_version", sl.set.v); n.set("weights", sl.set.weights); n.set("sector", sector); n.set("result", SECTORS[sector]); n.set("salt", salt); n.set("commit", commitOf(sl.k, sector, salt))
  n.set("players", 0); n.set("staked", 0); n.set("paid", 0)
  tx.save(n)
  return n
}
function settleRound(tx, r) {
  const st = r.getString("status")
  if (st === "SETTLED" || st === "VOID") return
  const k = r.getInt("k"), res = r.getString("result")
  const rw = lib().readJSON(r, "weights"), legacy = Array.isArray(rw) && rw.length !== SECTORS.length
  const by = {}
  tx.findRecordsByFilter("f7_bets", "k = {:k}", "", 100000, 0, { k }).forEach((b) => { const u = b.getString("uid"); (by[u] = by[u] || {})[b.getString("symbol")] = b.getInt("amount") })
  let staked = 0, paid = 0
  const top = []
  for (const uid in by) {
    staked += sum(by[uid])
    const p = payout(by[uid], res, legacy)
    if (p > 0 && !ledgerRow(tx, uid, "win:" + k)) { // مفتاح win:k الفريد = تسوية واحدة بس لكل عضو في الجولة
      const w = wallet(tx, uid), bal = w.getInt("balance") + p
      w.set("balance", bal); tx.save(w)
      ledger(tx, uid, k, "win", res, p, bal, "win:" + k)
      paid += p
      top.push({ u: uid, n: p })
    }
  }
  top.sort((a, b) => b.n - a.n)
  r.set("top", top.slice(0, 3).map((x) => { let name = ""; try { name = tx.findRecordById("users", x.u).getString("name").slice(0, 24) } catch (_) {} return { u: x.u, name, n: x.n } }))
  r.set("status", "SETTLED"); r.set("players", Object.keys(by).length); r.set("staked", staked); r.set("paid", paid)
  tx.save(r)
}
function voidRound(tx, r, why) {
  const st = r.getString("status")
  if (st === "SETTLED" || st === "VOID") return 0
  const k = r.getInt("k"), by = {}
  tx.findRecordsByFilter("f7_bets", "k = {:k}", "", 100000, 0, { k }).forEach((b) => { const u = b.getString("uid"); by[u] = (by[u] || 0) + b.getInt("amount") })
  let back = 0
  for (const uid in by) {
    if (by[uid] <= 0 || ledgerRow(tx, uid, "refund:" + k)) continue
    const w = wallet(tx, uid), bal = w.getInt("balance") + by[uid]
    w.set("balance", bal); tx.save(w)
    ledger(tx, uid, k, "refund", "", by[uid], bal, "refund:" + k)
    back += by[uid]
  }
  r.set("status", "VOID"); r.set("players", Object.keys(by).length); r.set("staked", back); r.set("note", String(why || "").slice(0, 200))
  tx.save(r)
  return Object.keys(by).length
}
function tick(app, now) {
  const c = conf(app)
  try {
    app.findRecordsByFilter("f7_rounds", "(status = 'OPEN' || status = 'LOCKED') && locks_at <= {:n}", "k", 50, 0, { n: now }).forEach((r) => {
      app.runInTransaction((tx) => {
        const x = tx.findRecordById("f7_rounds", r.id)
        if (now >= x.getInt("reveal_at")) settleRound(tx, x)
        else if (x.getString("status") === "OPEN") { x.set("status", "LOCKED"); tx.save(x) }
      })
    })
  } catch (err) { logErr(app, "tick: " + err) }
  return c
}

// ===== واجهة العضو =====
function view(r, now) {
  if (!r) return null
  const shown = now >= r.getInt("reveal_at") && r.getString("status") !== "VOID"
  let status = r.getString("status")
  if (status === "OPEN" && now >= r.getInt("locks_at")) status = "LOCKED"
  if (status === "LOCKED" && shown) status = "REVEALED"
  return {
    round_id: r.getInt("k"), status, opens_at: r.getInt("opens_at"), locks_at: r.getInt("locks_at"), reveal_at: r.getInt("reveal_at"), ends_at: r.getInt("ends_at"),
    config_version: r.getInt("config_version"), commit: r.getString("commit"), note: r.getString("note"),
    // القطاع بيتبعت مع بداية الدوران (بعد القفل، ومحدش يقدر يختار تاني) علشان العجلة تقف عليه بالظبط، والملح بعد الكشف
    sector: now >= r.getInt("locks_at") && r.getString("status") !== "VOID" ? r.getInt("sector") : null,
    result: shown ? r.getString("result") : null, salt: shown ? r.getString("salt") : null,
    top: shown ? lib().readJSON(r, "top") || [] : [],
  }
}
function lastResults(app, now) {
  return app.findRecordsByFilter("f7_rounds", "status = 'SETTLED' && reveal_at <= {:n}", "-reveal_at", 20, 0, { n: now }).map((r) => ({ k: r.getInt("k"), r: r.getString("result"), s: r.getInt("sector") }))
}
function walletOut(app, uid, open, hasBets) {
  let w = null
  try { w = app.findRecordById("f7_wallets", uid) } catch (_) {}
  const bal = w ? w.getInt("balance") : START
  return { balance: bal, start: START, refillBelow: REFILL_BELOW, canRefill: bal < REFILL_BELOW && open && !hasBets }
}
function todayWon(app, uid, k, now) {
  const ck = "f77day:" + uid, hit = $app.store().get(ck)
  if (hit && hit.k === k) return hit.v
  let v = 0
  try { app.findRecordsByFilter("f7_ledger", "uid = {:u} && kind = 'win' && created >= {:d}", "", 2000, 0, { u: uid, d: new Date(C().todayStart(now)).toISOString().replace("T", " ") }).forEach((x) => { v += x.getInt("amount") }) } catch (_) {}
  $app.store().set(ck, { k, v })
  return v
}
function snapshot(app, uid, now) {
  const c = tick(app, now), sl = slot(c, now)
  let r = null
  if (!c.paused) app.runInTransaction((tx) => { wallet(tx, uid); r = ensureRound(tx, sl) })
  const cur = r ? view(r, now) : null
  const alloc = r ? betsOf(app, uid, sl.k) : {}
  const prev = {}
  if (r) { const p0 = prevBets(app, uid, sl.k); SYMBOLS.forEach((x) => { if (p0[x] > 0) prev[x] = p0[x] }) }
  let mine = null
  if (cur && cur.result) { const win = ledgerRow(app, uid, "win:" + cur.round_id); mine = { staked: sum(alloc), won: win ? win.getInt("amount") : 0 } }
  if (cur && cur.status === "VOID") mine = { staked: sum(alloc), refunded: !!ledgerRow(app, uid, "refund:" + cur.round_id) }
  const open = !!(cur && cur.status === "OPEN")
  const s = sl.set
  return {
    now, paused: c.paused, round: cur, alloc, prev, mine,
    wallet: walletOut(app, uid, open, sum(alloc) > 0),
    today: cur ? todayWon(app, uid, cur.round_id + (cur.result ? 0.5 : 0), now) : 0,
    last: lastResults(app, now),
    cfg: { symbols: SYMBOLS, mult: MULT, sectors: SECTORS, chips: CHIPS, weights: s.weights, probs: probabilities(s.weights), expected: expected(s.weights), sel: s.sel, spin: s.spin, show: s.show, refillDay: s.refillDay, v: s.v, next: c.next && now < c.next.start ? { k: c.next.k0, v: c.next.v } : null },
  }
}
function rate(uid, now) {
  const rk = "f77rl:" + uid, last = Number($app.store().get(rk) || 0)
  if (now - last < ACT_GAP) lib().fail("بالراحة شوية 🙂")
  $app.store().set(rk, String(now))
}
// قبل أي كتابة: الجولة الحالية لازم تكون مفتوحة بوقت السيرفر (حتى لو ساعة الموبايل متغيرة)
function openRound(tx, c, now, body) {
  if (c.paused) lib().fail("الجولات واقفة دلوقتي")
  const sl = slot(c, now)
  if (body.k != null && Number(body.k) !== sl.k) lib().fail("الجولة دي خلصت")
  if (now >= sl.locks_at) lib().fail("الاختيار قفل، استنى الجولة الجاية")
  const r = ensureRound(tx, sl)
  if (r.getString("status") !== "OPEN" || Date.now() >= r.getInt("locks_at")) lib().fail("الاختيار قفل، استنى الجولة الجاية")
  return sl
}
function submit(app, me, body, now) {
  const uid = me.id, symbol = String(body.symbol || ""), chip = Number(body.chip), key = cleanKey(body.key)
  if (SYMBOLS.indexOf(symbol) < 0) lib().fail("اختار رمز")
  if (!Number.isSafeInteger(chip) || CHIPS.indexOf(chip) < 0) lib().fail("القيمة دي مش متاحة")
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, balance: dup.getInt("bal"), alloc: betsOf(app, uid, dup.getInt("k")) } // نفس الطلب اتبعت تاني: مفيش خصم تاني
  rate(uid, now)
  const c = tick(app, now)
  let out
  app.runInTransaction((tx) => {
    const sl = openRound(tx, c, now, body)
    const w = wallet(tx, uid), bal = w.getInt("balance")
    if (bal < chip) lib().fail("رصيدك مش كفاية")
    const alloc = betsOf(tx, uid, sl.k)
    if (sum(alloc) + chip > MAX_ROUND) lib().fail("وصلت للحد الأقصى في الجولة دي")
    let b = null
    try { b = tx.findFirstRecordByFilter("f7_bets", "k = {:k} && uid = {:u} && symbol = {:s}", { k: sl.k, u: uid, s: symbol }) } catch (_) {}
    if (!b) { b = new Record(tx.findCollectionByNameOrId("f7_bets")); b.set("k", sl.k); b.set("uid", uid); b.set("symbol", symbol); b.set("amount", 0) }
    b.set("amount", b.getInt("amount") + chip); tx.save(b)
    w.set("balance", bal - chip); tx.save(w)
    ledger(tx, uid, sl.k, "bet", symbol, -chip, bal - chip, key)
    alloc[symbol] = (alloc[symbol] | 0) + chip
    out = { k: sl.k, balance: bal - chip, alloc }
  })
  return out
}
function repeat(app, me, body, now) {
  const uid = me.id, key = cleanKey(body.key)
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, balance: dup.getInt("bal"), alloc: betsOf(app, uid, dup.getInt("k")) }
  rate(uid, now)
  const c = tick(app, now)
  let out
  app.runInTransaction((tx) => {
    const sl = openRound(tx, c, now, body)
    if (sum(betsOf(tx, uid, sl.k)) > 0) lib().fail("عندك اختيارات في الجولة دي خلاص")
    const prev = {}; const pb0 = prevBets(tx, uid, sl.k); SYMBOLS.forEach((s) => { if (pb0[s] > 0) prev[s] = pb0[s] })
    const need = sum(prev)
    if (need <= 0) lib().fail("مفيش اختيارات سابقة")
    if (need > MAX_ROUND) lib().fail("وصلت للحد الأقصى في الجولة دي")
    const w = wallet(tx, uid), bal = w.getInt("balance")
    if (bal < need) lib().fail("رصيدك مش كفاية تكرر")
    SYMBOLS.forEach((s) => {
      if (!(prev[s] > 0)) return
      const b = new Record(tx.findCollectionByNameOrId("f7_bets")); b.set("k", sl.k); b.set("uid", uid); b.set("symbol", s); b.set("amount", prev[s]); tx.save(b)
    })
    w.set("balance", bal - need); tx.save(w)
    ledger(tx, uid, sl.k, "repeat", "", -need, bal - need, key)
    out = { k: sl.k, balance: bal - need, alloc: prev }
  })
  return out
}
function cancel(app, me, body, now) {
  const uid = me.id, key = cleanKey(body.key)
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, balance: dup.getInt("bal"), back: dup.getInt("amount"), alloc: {} }
  rate(uid, now)
  const c = tick(app, now)
  let out
  app.runInTransaction((tx) => {
    const sl = openRound(tx, c, now, body)
    const rows = tx.findRecordsByFilter("f7_bets", "k = {:k} && uid = {:u}", "", 10, 0, { k: sl.k, u: uid })
    const back = rows.reduce((a, b) => a + b.getInt("amount"), 0)
    if (back <= 0) lib().fail("مفيش اختيار تلغيه")
    rows.forEach((b) => tx.delete(b))
    const w = wallet(tx, uid), bal = w.getInt("balance") + back
    w.set("balance", bal); tx.save(w)
    ledger(tx, uid, sl.k, "cancel", "", back, bal, key)
    out = { k: sl.k, balance: bal, back, alloc: {} }
  })
  return out
}
function refill(app, me, body, now) {
  const uid = me.id, key = cleanKey(body.key)
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, balance: dup.getInt("bal") }
  rate(uid, now)
  const c = tick(app, now)
  let out
  app.runInTransaction((tx) => {
    const w = wallet(tx, uid), bal = w.getInt("balance")
    if (bal >= REFILL_BELOW) lib().fail("التجديد متاح لما رصيدك يقل عن " + REFILL_BELOW)
    let sl
    try { sl = openRound(tx, c, now, {}) } catch (_) { lib().fail("التجديد في الجولة المفتوحة بس، استنى الجولة الجاية") }
    if (sum(betsOf(tx, uid, sl.k)) > 0) lib().fail("التجديد من غير اختيار في الجولة دي")
    const s = sl.set, day = C().dateStr(), used = w.getString("refillDay") === day ? w.getInt("refills") : 0
    if (used >= s.refillDay) lib().fail("خلصت مرات التجديد النهارده، جرب بكرة")
    w.set("balance", START); w.set("refillDay", day); w.set("refills", used + 1); tx.save(w)
    ledger(tx, uid, sl.k, "refill", "", START - bal, START, key)
    out = { balance: START, left: s.refillDay - used - 1 }
  })
  return out
}
// سجل الجولات اللي شاركت فيها: اخترت كام وطلع إيه وكسبت كام
function history(app, uid) {
  const rows = app.findRecordsByFilter("f7_ledger", "uid = {:u}", "-created", 200, 0, { u: uid })
  const by = {}, order = []
  rows.forEach((r) => {
    const kind = r.getString("kind"), k = r.getInt("k")
    if (["bet", "repeat", "cancel", "win", "refund"].indexOf(kind) < 0) return
    if (!by[k]) { by[k] = { k, staked: 0, won: 0, refunded: 0 }; order.push(k) }
    if (kind === "bet" || kind === "repeat") by[k].staked -= r.getInt("amount")
    if (kind === "cancel") by[k].staked -= r.getInt("amount")
    if (kind === "win") by[k].won += r.getInt("amount")
    if (kind === "refund") by[k].refunded += r.getInt("amount")
  })
  const ks = order.slice(0, 30)
  const rounds = {}
  ks.forEach((k) => { const r = roundRec(app, k); if (r) rounds[k] = r })
  const now = Date.now()
  return ks.filter((k) => by[k].staked > 0 || by[k].refunded > 0).map((k) => {
    const r = rounds[k], shown = r && now >= r.getInt("reveal_at") && r.getString("status") !== "VOID"
    return { ...by[k], result: shown ? r.getString("result") : null, status: r ? r.getString("status") : "" }
  })
}

// ===== الإدارة (مفيش أي أداة تحدد نتيجة جولة أو تعدّل رصيد عضو) =====
function admin(app) {
  const c = conf(app), now = Date.now(), sl = slot(c, now), L = O().kv(app, "f77_log")
  const days = {}
  app.findRecordsByFilter("f7_rounds", "created >= {:d}", "-k", 8000, 0, { d: new Date(now - 14 * 86400000).toISOString().replace("T", " ") }).forEach((r) => {
    const d = C().dateStr(r.getInt("opens_at")), x = days[d] || (days[d] = { day: d, rounds: 0, played: 0, players: 0, staked: 0, paid: 0, void: 0 })
    x.rounds++; if (r.getString("status") === "VOID") x.void++
    if (r.getInt("players") > 0) { x.played++; x.players += r.getInt("players"); x.staked += r.getInt("staked"); x.paid += r.getInt("paid") }
  })
  const r = roundRec(app, sl.k)
  return {
    cur: c.cur, next: c.next && now < c.next.start ? c.next : null, paused: c.paused, chips: CHIPS, mult: MULT, sectors: SECTORS,
    round: { k: sl.k, status: r ? view(r, now).status : "OPEN", players: app.countRecords("f7_bets", $dbx.exp("k = {:k}", { k: sl.k })) },
    probs: probabilities(sl.set.weights), expected: expected(sl.set.weights),
    stats: Object.keys(days).sort().reverse().map((k) => days[k]),
    wallets: app.countRecords("f7_wallets"), err: (L.err || []).slice().reverse(), log: c.log.slice().reverse(),
  }
}
function pushLog(d, entry) { d.log = (Array.isArray(d.log) ? d.log : []).concat([entry]).slice(-KEEP_LOG) }
function adminSave(app, uid, b) {
  b = b || {}
  const now = Date.now(), d = readCfg(app), c = conf(app)
  if (typeof b.paused === "boolean" && b.paused !== c.paused) {
    let n = 0
    if (b.paused) {
      app.findRecordsByFilter("f7_rounds", "status = 'OPEN' || status = 'LOCKED'", "k", 100, 0).forEach((r) => app.runInTransaction((tx) => { n += voidRound(tx, tx.findRecordById("f7_rounds", r.id), "إيقاف من الإدارة") }))
    }
    d.paused = b.paused
    pushLog(d, { at: now, by: uid, what: b.paused ? "إيقاف الجولات (رد القيم لـ " + n + " عضو)" : "تشغيل الجولات" })
    writeCfg(app, d)
    O().audit(app, uid, "games", "فروت 77: " + (b.paused ? "إيقاف" : "تشغيل"), GAME_ID, { refunded: n })
    return admin(app)
  }
  if (!b.set) return admin(app)
  const sl = slot(c, now), base = active(c, now)
  if (b.set.weights) {
    const w = cleanWeights(b.set.weights)
    if (!Array.isArray(b.set.weights) || w.some((x, i) => x !== Number(b.set.weights[i]))) lib().fail("الأوزان لازم تكون ٨ أرقام صحيحة من ٠ لـ ١٠٠، وكل رمز ليه قطاع بوزن")
  }
  const n = cleanSet({ ...base, ...b.set, weights: b.set.weights || base.weights })
  const next = { ...n, start: sl.ends_at, k0: sl.k + 1, v: Math.max(base.v, c.next ? c.next.v : 0) + 1 }
  d.cur = base; d.next = next
  const strip = (s) => { const o = { ...s }; delete o.start; delete o.k0; return o }
  pushLog(d, { at: now, by: uid, what: "إعدادات النسخة " + next.v + " من الجولة #" + next.k0, prev: strip(base), cur: strip(next) })
  writeCfg(app, d)
  O().audit(app, uid, "games", "فروت 77: الإعدادات (نسخة " + next.v + " من الجولة " + next.k0 + ")", GAME_ID, { previous: strip(base), current: strip(next) })
  return admin(app)
}
function route(e, fn) {
  const me = e.auth
  if (me.getBool("guest")) lib().forbid("سجّل حسابك الأول علشان تلعب")
  if (lib().appBanned(e.app, me.id)) lib().forbid("حسابك محظور")
  gate(e.app, me.id)
  const fns = { submit, repeat, cancel, refill }
  try { return e.json(200, fns[fn](e.app, me, e.requestInfo().body || {}, Date.now())) } catch (err) {
    if (err && err.status === 403) throw err
    if (!(err && err.status)) logErr(e.app, fn + ": " + err)
    lib().fail(String((err && err.message) || err))
  }
}

module.exports = { route, GAME_ID, SYMBOLS, MULT, LEGACY_MULT, SECTORS, WEIGHTS, CHIPS, START, REFILL_BELOW, DEF, cleanSet, cleanWeights, conf, slot, probabilities, expected, drawSector, payout, gate, logErr, tick, snapshot, submit, repeat, cancel, refill, history, walletOut, admin, adminSave }
