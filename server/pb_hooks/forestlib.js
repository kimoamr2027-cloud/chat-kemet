// 🌳 مهرجان الغابة — لعبة توقعات بكوينز الشات (بأمر المالك): الرهان بيتخصم من محفظة الكوينز، والمكسب بيدخلها كوينز (مابتعملش ماس)
// - نسبة الرجوع للاعبين (rtp) بتتحدد من اللوحة، والفرص بتتحسب منها لوحدها، ومعاها نتيجة «العاصفة 🌩️» (محدش بيكسب)
// - جداول ff_* بقت للجولات والرهانات والسجل بس (ff_wallets القديمة اتسابت زي ما هي ومابقتش بتستخدم)
// - السيرفر هو المرجع: المواعيد من ساعة السيرفر، والنتيجة بعشوائية آمنة على السيرفر، والعميل بيعرض ويبعت طلبات بس
// - الحالة: OPEN (اختيار) ← LOCKED (اتقفل واتسحبت النتيجة ومستخبية) ← REVEALED/SETTLED (النتيجة بانت واتصرفت) — أو VOID (إيقاف ورد القيم)
// - النتيجة مش بتعتمد على رصيد أو حساب أو اختيارات أي حد، ومفيش أي أداة إدارة لتحديد نتيجة أو تعديل فردي
// - الإعدادات (المدد والأوزان والتجديد) بتتطبق من الجولة اللي بعد الحالية بس (cur/next زي فود رويال)، ورقم النسخة بيتسجل في كل جولة
const GAME_ID = "forest-festival"
const ANIMALS = ["fox", "wolf", "tiger", "lion", "squirrel", "deer", "sheep", "rabbit"]
const MULT = { fox: 10, wolf: 15, tiger: 25, lion: 45, squirrel: 5, deer: 5, sheep: 5, rabbit: 5 }
const GROUPS = { wild: ["fox", "wolf", "tiger", "lion"], leaf: ["squirrel", "deer", "sheep", "rabbit"] }
const OUTCOMES = ANIMALS.concat(["wild", "leaf", "storm"])
// 🌩️ الفرص بالألف (مجموعها ١٠٠٠) محسوبة من نسبة الرجوع: كل حيوان فرصته × مضاعفه ≈ النسبة، والباقي «عاصفة» محدش بيكسب فيها
const SCALE = 1000, GW = { wild: 5, leaf: 10 }, RTP_MIN = 80, RTP_MAX = 97, RTP_DEF = 90
function weightsFor(rtp) {
  const w = {}
  let used = GW.wild + GW.leaf
  ANIMALS.forEach((a) => { const g = GROUPS.wild.indexOf(a) >= 0 ? GW.wild : GW.leaf; w[a] = Math.max(1, Math.floor(rtp * SCALE / 100 / MULT[a]) - g); used += w[a] })
  w.wild = GW.wild; w.leaf = GW.leaf; w.storm = Math.max(0, SCALE - used)
  return w
}
const WEIGHTS = weightsFor(RTP_DEF)
// قيم الرهان بالوحدة الداخلية (العضو بيشوفها ×30: 990 / 5,010 / 9,990 / 50,010 — أقرب أرقام لـ 1K/5K/10K/50K)
const CHIPS = [33, 167, 333, 1667]
const START = 0, REFILL_BELOW = 0, MAX_ROUND = 1667 * 20, ACT_GAP = 60, KEEP_LOG = 30
const EPOCH = 1767225600000
const DEF = { sel: 15, reveal: 4, show: 6, refillDay: 0, rtp: RTP_DEF, weights: WEIGHTS }
const G = () => require(`${__hooks}/gamelib.js`)
// جولة معمولة بالنظام القديم (نقاط مجانية): أوزانها مافيهاش «storm» — مفيش رهان كوينز فيها
const coinRound = (r) => { const w = lib().readJSON(r, "weights") || {}; return Object.prototype.hasOwnProperty.call(w, "storm") }

function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }
function C() { return require(`${__hooks}/cairo.js`) }
function SR() { return require(`${__hooks}/securerand.js`) }
function readCfg(app) { try { return lib().readJSON(app.findRecordById("config", "forestcfg"), "data") || {} } catch (_) { return {} } }
function writeCfg(app, data) {
  let rec = null
  try { rec = app.findRecordById("config", "forestcfg") } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", "forestcfg") }
  rec.set("data", data)
  app.save(rec)
}
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d }
function cleanWeights(w) {
  // أوزان أي جولة (قديمة بمجموع ١٠٠ أو جديدة بمجموع ١٠٠٠): أرقام صحيحة مش سالبة، والناقص = صفر
  if (!w || typeof w !== "object") return { ...WEIGHTS }
  const out = {}
  let sum = 0
  for (const o of OUTCOMES) { const n = o in w ? num(w[o], 0, SCALE, -1) : 0; if (n < 0) return { ...WEIGHTS }; out[o] = n; sum += n }
  if (sum <= 0 || ANIMALS.some((a) => out[a] < 1)) return { ...WEIGHTS }
  return out
}
function cleanSet(s) {
  s = s || {}
  const rtp = num(s.rtp, RTP_MIN, RTP_MAX, DEF.rtp)
  return { sel: num(s.sel, 10, 60, DEF.sel), reveal: num(s.reveal, 2, 10, DEF.reveal), show: num(s.show, 3, 15, DEF.show), refillDay: 0, rtp, weights: weightsFor(rtp) }
}
function conf(app) {
  const d = readCfg(app)
  const cur = d.cur && d.cur.start ? { ...cleanSet(d.cur), start: d.cur.start, k0: d.cur.k0, v: d.cur.v | 0 || 1 } : { ...cleanSet({}), start: EPOCH, k0: 0, v: 1 }
  const next = d.next && d.next.start ? { ...cleanSet(d.next), start: d.next.start, k0: d.next.k0, v: d.next.v | 0 || cur.v + 1 } : null
  return { cur, next, paused: !!d.paused, log: Array.isArray(d.log) ? d.log : [] }
}
const active = (c, now) => (c.next && now >= c.next.start ? c.next : c.cur)
const cycle = (s) => (s.sel + s.reveal + s.show) * 1000
// الجولة رقم k (أو الحالية) بمواعيدها من جدول الإعدادات
function slot(c, now) {
  const s = active(c, now), cy = cycle(s), i = Math.floor((now - s.start) / cy), opens = s.start + i * cy
  return { k: s.k0 + i, opens_at: opens, locks_at: opens + s.sel * 1000, reveal_at: opens + (s.sel + s.reveal) * 1000, ends_at: opens + cy, set: s }
}
function probabilities(w) { const t = OUTCOMES.reduce((a, o) => a + w[o], 0), out = {}; OUTCOMES.forEach((o) => { out[o] = w[o] / t }); return out }
function expected(w) {
  const p = probabilities(w), out = {}
  ANIMALS.forEach((a) => { out[a] = Math.round((p[a] + p[GROUPS.wild.indexOf(a) >= 0 ? "wild" : "leaf"]) * MULT[a] * 1000) / 1000 })
  return out
}
function drawFrom(u, w) {
  const t = OUTCOMES.reduce((a, o) => a + w[o], 0)
  let x = u * t
  for (const o of OUTCOMES) { if (x < w[o]) return o; x -= w[o] }
  return OUTCOMES[OUTCOMES.length - 1]
}
function matched(o) { return GROUPS[o] ? GROUPS[o].slice() : ANIMALS.indexOf(o) >= 0 ? [o] : [] }
function payout(alloc, o) {
  const wins = {}
  let total = 0
  matched(o).forEach((a) => { const v = alloc[a] | 0; if (v > 0) { wins[a] = v * MULT[a]; total += wins[a] } })
  return { total, wins }
}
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
  try { const d = O().kv(app, "forest_log"); d.err = (d.err || []).slice(-(KEEP_LOG - 1)); d.err.push({ at: Date.now(), msg: String(msg).slice(0, 200) }); O().setKv(app, "forest_log", d) } catch (_) {}
}
const cleanKey = (k) => { const s = String(k || ""); if (!/^[A-Za-z0-9_-]{8,64}$/.test(s)) lib().fail("طلب غير صالح"); return s }

// ===== المحفظة (كوينز الشات) والسجل =====
// ff_wallets القديمة (نقاط مجانية) لسه موجودة للجولات القديمة بس (قبل التحويل للكوينز)
function oldWallet(tx, uid) {
  try { return tx.findRecordById("ff_wallets", uid) } catch (_) {}
  const w = new Record(tx.findCollectionByNameOrId("ff_wallets"))
  w.set("id", uid); w.set("balance", 0); w.set("refills", 0); w.set("refillDay", "")
  tx.save(w)
  return w
}
const coinsOf = (tx, uid) => G().wallet(tx, uid).getInt("coins")
// الجزء المدفوع اللي اتخصم في رهان بيتكتب جوه السجل ("fox:12") علشان لو اتلغى يرجع مدفوع زي ما كان
function paidPart(tx, uid, k) {
  let n = 0
  // الرهانات بتزود، واللي رجع قبل كده (إلغاء) بيتخصم — علشان مايرجعش مدفوع مرتين
  tx.findRecordsByFilter("ff_ledger", "uid = {:u} && k = {:k} && (kind = 'bet' || kind = 'cancel')", "", 400, 0, { u: uid, k }).forEach((r) => {
    const x = r.getString("animal").split(":"), v = Number(x[1]) || 0
    n += r.getString("kind") === "bet" ? v : -v
  })
  return Math.max(0, n)
}
// رجوع رهان (إلغاء أو جولة اتلغت): الكوينز بترجع، والجزء المدفوع بيرجع مدفوع
function giveBack(tx, uid, k, back, note) {
  const p = paidPart(tx, uid, k)
  const bal = G().addCoins(tx, uid, back, "forest", note), give = Math.min(p, back)
  if (give > 0) { const w = G().wallet(tx, uid); w.set("paid", Math.min(w.getInt("coins"), w.getInt("paid") + give)); tx.save(w) }
  return { bal, give }
}
function ledgerRow(app, uid, key) { try { return app.findFirstRecordByFilter("ff_ledger", "uid = {:u} && key = {:k}", { u: uid, k: key }) } catch (_) { return null } }
function ledger(tx, uid, k, kind, animal, amount, bal, key) {
  const r = new Record(tx.findCollectionByNameOrId("ff_ledger"))
  r.set("uid", uid); r.set("k", k); r.set("kind", kind); r.set("animal", animal); r.set("amount", amount); r.set("bal", bal); r.set("key", key)
  tx.save(r) // الـ unique index (uid, key) بيرفض أي تكرار حتى لو طلبين وصلوا مع بعض
  return r
}
function myBets(app, uid, k) {
  const alloc = {}
  app.findRecordsByFilter("ff_bets", "k = {:k} && uid = {:u}", "", 20, 0, { k, u: uid }).forEach((b) => { alloc[b.getString("animal")] = b.getInt("amount") })
  return alloc
}
const sum = (o) => Object.keys(o).reduce((a, k) => a + (o[k] | 0), 0)

// ===== الجولات =====
function roundRec(app, k) { try { return app.findFirstRecordByFilter("ff_rounds", "k = {:k}", { k }) } catch (_) { return null } }
function ensureRound(tx, sl) {
  const r = roundRec(tx, sl.k)
  if (r) return r
  const n = new Record(tx.findCollectionByNameOrId("ff_rounds"))
  n.set("k", sl.k); n.set("status", "OPEN"); n.set("opens_at", sl.opens_at); n.set("locks_at", sl.locks_at); n.set("reveal_at", sl.reveal_at); n.set("ends_at", sl.ends_at)
  n.set("config_version", sl.set.v); n.set("weights", sl.set.weights); n.set("players", 0); n.set("staked", 0); n.set("paid", 0)
  tx.save(n)
  return n
}
// القفل: النتيجة بتتسحب مرة واحدة بالأوزان المثبتة في الجولة نفسها (مستخبية لحد reveal_at)
function lockRound(tx, r) {
  if (r.getString("result")) return
  const w = cleanWeights(lib().readJSON(r, "weights"))
  r.set("result", drawFrom(SR().random(), w)); r.set("status", "LOCKED")
  tx.save(r)
}
// التسوية: مرة واحدة بس (الحالة + مفتاح win:k الفريد لكل عضو)
function settleRound(tx, r) {
  const st = r.getString("status")
  if (st === "SETTLED" || st === "VOID") return
  lockRound(tx, r)
  const k = r.getInt("k"), res = r.getString("result"), coin = coinRound(r)
  const by = {}
  tx.findRecordsByFilter("ff_bets", "k = {:k}", "", 100000, 0, { k }).forEach((b) => { const u = b.getString("uid"); (by[u] = by[u] || {})[b.getString("animal")] = b.getInt("amount") })
  let staked = 0, paid = 0
  const top = []
  for (const uid in by) {
    staked += sum(by[uid])
    const p = payout(by[uid], res)
    if (p.total > 0 && !ledgerRow(tx, uid, "win:" + k)) {
      let bal
      if (coin) bal = G().addCoins(tx, uid, p.total, "forest", "🌳 كسبت في مهرجان الغابة")
      else { const w = oldWallet(tx, uid); bal = w.getInt("balance") + p.total; w.set("balance", bal); tx.save(w) }
      ledger(tx, uid, k, "win", res, p.total, bal, "win:" + k)
      paid += p.total
      top.push({ u: uid, n: p.total })
    }
  }
  // أكبر ٣ فايزين حقيقيين (أسمائهم من حساباتهم)، مفيش أي أسماء أو أرقام وهمية
  top.sort((a, b) => b.n - a.n)
  r.set("top", top.slice(0, 3).map((x) => { let name = ""; try { name = tx.findRecordById("users", x.u).getString("name").slice(0, 24) } catch (_) {} return { u: x.u, name, n: x.n } }))
  r.set("status", "SETTLED"); r.set("players", Object.keys(by).length); r.set("staked", staked); r.set("paid", paid)
  tx.save(r)
}
// إيقاف قبل التسوية: كل القيم المخصصة بترجع لأصحابها (مفتاح refund:k) والجولة بتتقفل VOID بسبب مكتوب
function voidRound(tx, r, why) {
  const st = r.getString("status")
  if (st === "SETTLED" || st === "VOID") return 0
  const k = r.getInt("k"), by = {}, coin = coinRound(r)
  tx.findRecordsByFilter("ff_bets", "k = {:k}", "", 100000, 0, { k }).forEach((b) => { const u = b.getString("uid"); by[u] = (by[u] || 0) + b.getInt("amount") })
  let back = 0
  for (const uid in by) {
    if (by[uid] <= 0 || ledgerRow(tx, uid, "refund:" + k)) continue
    let bal
    if (coin) bal = giveBack(tx, uid, k, by[uid], "🌳 رجوع رهان مهرجان الغابة (الجولة اتلغت)").bal
    else { const w = oldWallet(tx, uid); bal = w.getInt("balance") + by[uid]; w.set("balance", bal); tx.save(w) }
    ledger(tx, uid, k, "refund", "", by[uid], bal, "refund:" + k)
    back += by[uid]
  }
  r.set("status", "VOID"); r.set("result", ""); r.set("players", Object.keys(by).length); r.set("staked", back); r.set("note", String(why || "").slice(0, 200))
  tx.save(r)
  return Object.keys(by).length
}
// بيقفل ويسوّي أي جولة عدّى وقتها (من أي طلب أو من الـ cron كل دقيقة)
function tick(app, now) {
  const c = conf(app)
  try {
    const due = app.findRecordsByFilter("ff_rounds", "(status = 'OPEN' || status = 'LOCKED') && locks_at <= {:n}", "k", 50, 0, { n: now })
    due.forEach((r) => {
      app.runInTransaction((tx) => {
        const x = tx.findRecordById("ff_rounds", r.id)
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
  return app.findRecordsByFilter("ff_rounds", "status = 'SETTLED' && reveal_at <= {:n}", "-k", 20, 0, { n: now }).map((r) => ({ k: r.getInt("k"), r: r.getString("result") }))
}
function walletOut(app, uid) {
  let bal = 0
  try { bal = app.findRecordById("wallets", uid).getInt("coins") } catch (_) {}
  return { balance: bal, start: 0, refillBelow: 0, canRefill: false }
}
function snapshot(app, uid, now) {
  const c = tick(app, now), sl = slot(c, now)
  let r = null
  if (!c.paused) app.runInTransaction((tx) => { r = ensureRound(tx, sl) })
  // الجولة اللي قبلها لو لسه في وقت عرض النتيجة؟ لأ: كل جولة ليها وقت عرض جوه دورتها، فالحالية بس
  const cur = r ? view(r, now) : null
  const alloc = r ? myBets(app, uid, sl.k) : {}
  let mine = null
  if (cur && cur.result) { const win = ledgerRow(app, uid, "win:" + cur.round_id); mine = { staked: sum(alloc), won: win ? win.getInt("amount") : 0 } }
  if (cur && cur.status === "VOID") mine = { staked: sum(alloc), refunded: !!ledgerRow(app, uid, "refund:" + cur.round_id) }
  const s = sl.set
  return {
    now, paused: c.paused, round: cur, alloc, mine,
    wallet: walletOut(app, uid),
    last: lastResults(app, now),
    cfg: { animals: ANIMALS, mult: MULT, groups: GROUPS, outcomes: OUTCOMES, chips: CHIPS, weights: s.weights, probs: probabilities(s.weights), expected: expected(s.weights), sel: s.sel, reveal: s.reveal, show: s.show, refillDay: 0, rtp: s.rtp, v: s.v, next: c.next && now < c.next.start ? { k: c.next.k0, v: c.next.v } : null },
  }
}
function rate(uid, now) {
  const rk = "ffrl:" + uid, last = Number($app.store().get(rk) || 0)
  if (now - last < ACT_GAP) lib().fail("بالراحة شوية 🙂")
  $app.store().set(rk, String(now))
}
function predict(app, me, body, now) {
  const uid = me.id, animal = String(body.animal || ""), chip = Number(body.chip), key = cleanKey(body.key)
  if (ANIMALS.indexOf(animal) < 0) lib().fail("اختار حيوان")
  if (!Number.isSafeInteger(chip) || CHIPS.indexOf(chip) < 0) lib().fail("القيمة دي مش متاحة")
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, balance: dup.getInt("bal"), alloc: myBets(app, uid, dup.getInt("k")) } // نفس الطلب اتبعت تاني (reconnect/retry): مفيش خصم تاني
  rate(uid, now)
  const c = tick(app, now)
  if (c.paused) lib().fail("الجولات واقفة دلوقتي")
  const sl = slot(c, now)
  if (body.k != null && Number(body.k) !== sl.k) lib().fail("الجولة دي خلصت")
  if (now >= sl.locks_at) lib().fail("الاختيار قفل، استنى الجولة الجاية")
  let out
  app.runInTransaction((tx) => {
    const r = ensureRound(tx, sl)
    if (r.getString("status") !== "OPEN" || Date.now() >= r.getInt("locks_at")) lib().fail("الاختيار قفل، استنى الجولة الجاية")
    if (!coinRound(r)) lib().fail("استنى الجولة الجاية 🌳")
    const bal = coinsOf(tx, uid)
    if (bal < chip) lib().fail("رصيدك مش مكفي — اشحن كوينز")
    const alloc = myBets(tx, uid, sl.k)
    if (sum(alloc) + chip > MAX_ROUND) lib().fail("وصلت للحد الأقصى في الجولة دي")
    let b = null
    try { b = tx.findFirstRecordByFilter("ff_bets", "k = {:k} && uid = {:u} && animal = {:a}", { k: sl.k, u: uid, a: animal }) } catch (_) {}
    if (!b) { b = new Record(tx.findCollectionByNameOrId("ff_bets")); b.set("k", sl.k); b.set("uid", uid); b.set("animal", animal); b.set("amount", 0) }
    b.set("amount", b.getInt("amount") + chip); tx.save(b)
    const gw = G().wallet(tx, uid), fromPaid = Math.min(chip, Math.max(0, Math.min(gw.getInt("paid"), gw.getInt("coins"))))
    const left = G().addCoins(tx, uid, -chip, "forest", "🌳 رهان مهرجان الغابة")
    ledger(tx, uid, sl.k, "bet", animal + ":" + fromPaid, -chip, left, key)
    alloc[animal] = (alloc[animal] | 0) + chip
    out = { k: sl.k, balance: left, alloc }
  })
  return out
}
function cancel(app, me, body, now) {
  const uid = me.id, key = cleanKey(body.key)
  const dup = ledgerRow(app, uid, key)
  if (dup) return { dup: true, balance: dup.getInt("bal"), back: dup.getInt("amount"), alloc: {} }
  rate(uid, now)
  const c = tick(app, now), sl = slot(c, now)
  if (body.k != null && Number(body.k) !== sl.k) lib().fail("الجولة دي خلصت")
  if (now >= sl.locks_at) lib().fail("الجولة اتقفلت، مينفعش تلغي")
  let out
  app.runInTransaction((tx) => {
    const r = roundRec(tx, sl.k)
    if (!r || r.getString("status") !== "OPEN" || Date.now() >= r.getInt("locks_at")) lib().fail("الجولة اتقفلت، مينفعش تلغي")
    const rows = tx.findRecordsByFilter("ff_bets", "k = {:k} && uid = {:u}", "", 20, 0, { k: sl.k, u: uid })
    const back = rows.reduce((a, b) => a + b.getInt("amount"), 0)
    if (back <= 0) lib().fail("مفيش اختيار تلغيه")
    rows.forEach((b) => tx.delete(b))
    const gb = giveBack(tx, uid, sl.k, back, "🌳 إلغاء رهان مهرجان الغابة"), bal = gb.bal
    ledger(tx, uid, sl.k, "cancel", "p:" + gb.give, back, bal, key)
    out = { k: sl.k, balance: bal, back, alloc: {} }
  })
  return out
}
// التجديد المجاني اتشال (بأمر المالك): اللعب بكوينز الشات
function refill() { lib().fail("التجديد المجاني اتشال — اللعب بالكوينز دلوقتي") }
function history(app, uid) {
  const rows = app.findRecordsByFilter("ff_ledger", "uid = {:u}", "-created", 40, 0, { u: uid })
  return rows.map((r) => ({ k: r.getInt("k"), kind: r.getString("kind"), animal: r.getString("animal"), amount: r.getInt("amount"), bal: r.getInt("bal"), at: r.getString("created") }))
}

// ===== الإدارة (مفيش أي أداة تحدد نتيجة جولة أو تعدّل رصيد عضو) =====
function admin(app) {
  const c = conf(app), now = Date.now(), sl = slot(c, now), L = O().kv(app, "forest_log")
  const days = {}
  app.findRecordsByFilter("ff_rounds", "created >= {:d}", "-k", 5000, 0, { d: new Date(now - 14 * 86400000).toISOString().replace("T", " ") }).forEach((r) => {
    const d = C().dateStr(r.getInt("opens_at")), x = days[d] || (days[d] = { day: d, rounds: 0, played: 0, players: 0, staked: 0, paid: 0, void: 0 })
    x.rounds++; if (r.getString("status") === "VOID") x.void++
    if (r.getInt("players") > 0) { x.played++; x.players += r.getInt("players"); x.staked += r.getInt("staked"); x.paid += r.getInt("paid") }
  })
  const r = roundRec(app, sl.k)
  return {
    cur: c.cur, next: c.next && now < c.next.start ? c.next : null, paused: c.paused, chips: CHIPS, mult: MULT, outcomes: OUTCOMES,
    round: { k: sl.k, status: r ? r.getString("status") : "OPEN", players: app.countRecords("ff_bets", $dbx.exp("k = {:k}", { k: sl.k })) },
    probs: probabilities(sl.set.weights), expected: expected(sl.set.weights),
    stats: Object.keys(days).sort().reverse().map((k) => days[k]),
    wallets: app.countRecords("ff_wallets"), rtp: sl.set.rtp, rtpMin: RTP_MIN, rtpMax: RTP_MAX, err: (L.err || []).slice().reverse(), log: c.log.slice().reverse(),
  }
}
function pushLog(d, entry) { d.log = (Array.isArray(d.log) ? d.log : []).concat([entry]).slice(-KEEP_LOG) }
// التعديلات بتبدأ من الجولة اللي بعد الحالية، برقم نسخة جديد (والعضو بيشوف إعلان «إعدادات جديدة من الجولة #»)
function adminSave(app, uid, b) {
  b = b || {}
  const now = Date.now(), d = readCfg(app), c = conf(app)
  if (typeof b.paused === "boolean" && b.paused !== c.paused) {
    let n = 0
    if (b.paused) {
      // إيقاف: الجولة المفتوحة/المقفولة اللي لسه ما اتسوتش بترجع قيمها لأصحابها
      const open = app.findRecordsByFilter("ff_rounds", "status = 'OPEN' || status = 'LOCKED'", "k", 100, 0)
      open.forEach((r) => app.runInTransaction((tx) => { n += voidRound(tx, tx.findRecordById("ff_rounds", r.id), "إيقاف من الإدارة") }))
    }
    d.paused = b.paused
    pushLog(d, { at: now, by: uid, what: b.paused ? "إيقاف الجولات (رد القيم لـ " + n + " عضو)" : "تشغيل الجولات" })
    writeCfg(app, d)
    O().audit(app, uid, "games", "مهرجان الغابة: " + (b.paused ? "إيقاف" : "تشغيل"), GAME_ID, { refunded: n })
    return admin(app)
  }
  if (!b.set) return admin(app)
  const sl = slot(c, now), base = active(c, now)
  if ("rtp" in b.set) { const x = Number(b.set.rtp); if (!Number.isInteger(x) || x < RTP_MIN || x > RTP_MAX) lib().fail("نسبة الرجوع لازم تكون رقم صحيح من " + RTP_MIN + " لـ " + RTP_MAX) }
  const n = cleanSet({ ...base, ...b.set })
  const next = { ...n, start: sl.ends_at, k0: sl.k + 1, v: Math.max(base.v, c.next ? c.next.v : 0) + 1 }
  d.cur = base; d.next = next
  const strip = (s) => { const o = { ...s }; delete o.start; delete o.k0; return o }
  pushLog(d, { at: now, by: uid, what: "إعدادات النسخة " + next.v + " من الجولة #" + next.k0, prev: strip(base), cur: strip(next) })
  writeCfg(app, d)
  O().audit(app, uid, "games", "مهرجان الغابة: الإعدادات (نسخة " + next.v + " من الجولة " + next.k0 + ")", GAME_ID, { previous: strip(base), current: strip(next) })
  return admin(app)
}

// طلبات الكتابة (اختيار/إلغاء/تجديد): عضو مسجل ومش محظور، واللعبة متاحة له
function route(e, fn) {
  const me = e.auth
  if (me.getBool("guest")) lib().forbid("سجّل حسابك الأول علشان تلعب")
  if (lib().appBanned(e.app, me.id)) lib().forbid("حسابك محظور")
  gate(e.app, me.id)
  const fns = { predict, cancel, refill }
  try { return e.json(200, fns[fn](e.app, me, e.requestInfo().body || {}, Date.now())) } catch (err) {
    if (err && err.status === 403) throw err
    if (!(err && err.status)) logErr(e.app, fn + ": " + err)
    lib().fail(String((err && err.message) || err))
  }
}

module.exports = { route, weightsFor, RTP_MIN, RTP_MAX, coinRound, GAME_ID, ANIMALS, MULT, GROUPS, OUTCOMES, WEIGHTS, CHIPS, START, REFILL_BELOW, DEF, cleanSet, cleanWeights, conf, slot, probabilities, expected, drawFrom, matched, payout, gate, logErr, tick, snapshot, predict, cancel, refill, history, walletOut, admin, adminSave }
