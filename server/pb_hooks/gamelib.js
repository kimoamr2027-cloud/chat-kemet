// منطق الألعاب والكوينز على السيرفر (بيتحمّل بـ require جوه كل handler)
// نفس قواعد التطبيق بالظبط، بس السيرفر هو اللي بيرمي النرد ويوزّع ويحسب
const SR = require(`${__hooks}/securerand.js`) // عشوائية آمنة (crypto) بدل Math.random
const lib = require(`${__hooks}/lib.js`)

const WELCOME = 300
const GUEST_WELCOME = 100 // الزائر: 100 علشان يجرّب الألعاب، ولما يسجّل ياخد الباقي (200)
const FEES = [0, 20, 50, 100]
const DAILY = [50, 50, 75, 75, 100, 100, 250]
const FREE_WIN = 30 // مكافأة الفوز (ومع الدخولية بتتزوّد عليها الحصالة)
const PLAYED = 5 // اللي يكمّل اللعبة للآخر ويخسر
const GAMES_CAP = 150 // أقصى مكافآت ألعاب في اليوم (الحصالة نفسها مالهاش حد لأنها فلوس اللاعبين)
const VOICE_MIN = 30 // دقايق الغرفة الصوتية في اليوم
const VOICE_COINS = 50
const QUIZ_COINS = 20
// 🪙 مستوى الكوينز المجانية (الترحيب، هدايا التسجيل، مكافآت الألعاب، الغرفة الصوتية): المالك بيختاره من اللوحة
// full = زي ما هي (الافتراضي) · half = النص · quarter = الربع. الكوينز المدفوعة والأسعار مابتتأثرش
const FREE_LEVELS = { full: 1, half: 0.5, quarter: 0.25 }
function freeLevel(app) {
  try { const d = lib.readJSON(app.findRecordById("config", "freecoins"), "data") || {}; return FREE_LEVELS[d.level] ? d.level : "full" } catch (_) { return "full" }
}
const freeMul = (app) => FREE_LEVELS[freeLevel(app)]
// 🎁 هدية كل يوم بعد هدايا التسجيل (اليوم الـ٨ وبعده): المالك/المالية بيحدد الرقم من اللوحة (بالوحدة الداخلية)
// ٠ = مقفولة (زي الأول: الهدية بتقف بعد ٧ أيام). الرقم ده بالظبط، مابيتأثرش بمستوى الكوينز المجانية
const DAILY_AFTER_MAX = 5000 // = ١٠٠ جنيه في اليوم (١٥٠٬٠٠٠ قدام العضو) — حد أمان
function dailyAfter(app) {
  try { const n = parseInt((lib.readJSON(app.findRecordById("config", "dailyafter"), "data") || {}).n, 10); return n > 0 && n <= DAILY_AFTER_MAX ? n : 0 } catch (_) { return 0 }
}
const sc = (app, n) => Math.max(1, Math.round(n * freeMul(app)))
const TURN_MS = 30 * 1000
const DOMINO_TURN_MS = 30 * 1000
const ROUND_MS = 45 * 1000
const GAME_AR = { ludo: "لودو", snakes: "السلم والتعبان", domino: "دومينو", carrom: "كيرم", cards: "ورق كيمت", pool: "بلياردو" }

const CT = require(`${__hooks}/cairo.js`) // توقيت مصر بالصيفي
const dayNum = () => CT.dayNum(Date.now())
const dayOf = (ms) => CT.dayNum(ms)
function weekKey(ms) {
  const d = new Date(ms || Date.now())
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear()
  const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)
  return y + "-W" + String(w).padStart(2, "0")
}
const rand = (n) => Math.floor(SR.random() * n)

// ===== الكوينز =====
function logCoins(tx, uid, amount, kind, note) {
  const r = new Record(tx.findCollectionByNameOrId("coinlog"))
  r.set("owner", uid); r.set("amount", amount); r.set("kind", kind); r.set("note", String(note || "").slice(0, 80))
  tx.save(r)
}
// المحفظة (ولو مش موجودة بتتعمل بهدية البداية: ٥٠٠ للعضو، ١٠٠ للزائر)
function wallet(tx, uid) {
  try { return tx.findRecordById("wallets", uid) } catch (_) {}
  let guest = false
  try { guest = tx.findRecordById("users", uid).getBool("guest") } catch (_) {}
  const amount = sc(tx, guest ? GUEST_WELCOME : WELCOME)
  const w = new Record(tx.findCollectionByNameOrId("wallets"))
  w.set("id", uid); w.set("coins", amount); w.set("day", 0); w.set("streak", 0)
  tx.save(w)
  if (guest) logCoins(tx, uid, amount, "guest-gift", "هدية الزائر علشان تجرّب الألعاب")
  else logCoins(tx, uid, amount, "welcome", "هدية الترحيب")
  return w
}
// الزائر سجّل: ياخد باقي هدية الترحيب (مرة واحدة بس)
function memberBonus(tx, uid) {
  try { tx.findRecordById("wallets", uid) } catch (_) { return 0 } // مالوش محفظة: هياخد الـ500 كاملة أول ما يفتح الألعاب
  try { tx.findFirstRecordByFilter("coinlog", "owner = {:u} && kind = 'guest-gift'", { u: uid }) } catch (_) { return 0 }
  try { tx.findFirstRecordByFilter("coinlog", "owner = {:u} && kind = 'welcome'", { u: uid }); return 0 } catch (_) {}
  const rest = Math.max(0, sc(tx, WELCOME) - sc(tx, GUEST_WELCOME))
  addCoins(tx, uid, rest, "welcome", "باقي هدية الترحيب بعد التسجيل 🎉")
  return rest
}
function addCoins(tx, uid, amount, kind, note) {
  const w = wallet(tx, uid)
  if (w.getInt("coins") + amount < 0) lib.fail("رصيدك مش مكفي")
  // 💎 الجزء المدفوع من الرصيد (لحساب أرباح المضيفين): الشحن بيزوّده، والصرف بياخد من المدفوع الأول
  // (بأمر المالك: الهدية من عضو شاحن بتعمل ماس على طول، والمجاني بيتصرف بعد ما المدفوع يخلص). ومفيش أي تغيير في الرصيد نفسه.
  const before = w.getInt("coins")
  let paid = Math.min(w.getInt("paid"), before)
  if ((kind === "topup" || kind === "earn-convert") && amount > 0) paid += amount
  else if (amount < 0) paid = Math.max(0, paid + amount)
  w.set("paid", Math.max(0, paid))
  w.set("coins", w.getInt("coins") + amount)
  tx.save(w)
  logCoins(tx, uid, amount, kind, note)
  return w.getInt("coins")
}

// ===== الترابيزات =====
function load(tx, id) {
  let rec
  try { rec = tx.findRecordById("tables", String(id || "")) } catch (_) { lib.fail("الترابيزة مش موجودة") }
  const t = lib.readJSON(rec, "state") || {}
  t.id = rec.id; t.kind = rec.getString("kind"); t.status = rec.getString("status"); t.host = rec.getString("host")
  t.seats = lib.readJSON(rec, "seats") || []
  t.left = t.left || {}; t.refunded = t.refunded || {}; t.paid = t.paid || {}; t.names = t.names || {}
  return { rec, t }
}
function save(tx, rec, t) {
  const st = {}
  for (const k in t) if (["id", "kind", "status", "host", "seats"].indexOf(k) < 0) st[k] = t[k]
  rec.set("status", t.status); rec.set("host", t.host); rec.set("seats", t.seats); rec.set("state", st)
  tx.save(rec)
}
function nextSeat(t, from) {
  const n = t.seats.length
  for (let k = 1; k < n; k++) { const j = (from + k) % n; if (!t.left[t.seats[j]]) return j }
  return (from + 1) % n
}
const colorsFor = (n) => (n === 2 ? [0, 26] : n === 3 ? [0, 13, 26] : [0, 13, 26, 39])
const startPos = (kind, mode) => (kind === "snakes" ? 0 : mode === "quick" ? [0, 0, 57, 57] : [0, 0, 0, 0])
function seatOf(t, uid) { const s = t.seats.indexOf(uid); if (s < 0) lib.forbid("انت مش في الترابيزة دي"); return s }
function myTurn(t, uid) {
  if (t.status !== "playing") lib.fail("اللعبة مش شغالة")
  const s = seatOf(t, uid)
  if (t.turn !== s || t.left[uid]) lib.forbid("مش دورك")
  return s
}

// رجوع دخولية لاعب
function refund(tx, t, uid) {
  if (!t.fee || !t.paid[uid] || t.refunded[uid]) return
  t.refunded[uid] = true
  addCoins(tx, uid, t.fee, "refund", "رجوع دخولية " + GAME_AR[t.kind])
}
// الحصالة: الدخولية × اللي دفعوا ولسه فلوسهم مارجعتش
function potOf(t) {
  if (!t.fee) return 0
  return t.fee * t.seats.filter((u) => t.paid[u] && !t.refunded[u]).length
}
// مكافأة من الألعاب (بحد أقصى في اليوم) — بترجّع اللي اتدفع فعلًا
function gameBonus(tx, uid, amount, kind, note) {
  const w = wallet(tx, uid)
  const today = dayNum()
  const used = w.getInt("gday") === today ? w.getInt("gsum") : 0
  const give = Math.max(0, Math.min(amount, sc(tx, GAMES_CAP) - used))
  w.set("gday", today); w.set("gsum", used + give)
  tx.save(w)
  if (give > 0) addCoins(tx, uid, give, kind, note)
  return give
}
// المكسب: ترتيب الأسبوع + الكوينز. لو الأدمن كسب ترابيزة بدخولية: الكل ياخد فلوسه
function finish(tx, rec, t, uid) {
  t.status = "done"; t.winner = uid; t.winnerName = t.names[uid] || ""; t.finishedAt = Date.now()
  const week = weekKey()
  let score
  try { score = tx.findRecordById("scores", t.kind + "_" + uid) } catch (_) {
    score = new Record(tx.findCollectionByNameOrId("scores")); score.set("id", t.kind + "_" + uid); score.set("board", t.kind); score.set("uid", uid)
  }
  score.set("n", score.getString("week") === week ? score.getInt("n") + 1 : 1); score.set("week", week); score.set("name", t.names[uid] || "")
  tx.save(score)
  if (lib.isAdmin(tx, uid)) {
    for (const u of t.seats) refund(tx, t, u)
  } else {
    // الفايز: الحصالة (فلوس اللاعبين) + مكافأة الفوز
    // 🎲 التطبيق بياخد نسبته من الحصالة (rake من «مكسب وخسارة الألعاب»)، والفايز بياخد الباقي
    const full = potOf(t)
    let rake = 0
    try { rake = require(`${__hooks}/luckeconomylib.js`).read(tx).data.rake || 0 } catch (_) {}
    const pot = full - Math.floor(full * rake / 100)
    if (pot) addCoins(tx, uid, pot, "win", "حصالة " + GAME_AR[t.kind] + " (ترابيزة " + t.fee + (rake ? " − " + rake + "٪ للتطبيق" : "") + ")")
    t.pot = full; t.rake = full - pot
    const bonus = gameBonus(tx, uid, sc(tx, FREE_WIN), "win", "كسبت " + GAME_AR[t.kind])
    t.won = pot + bonus
  }
  // اللي كمّلوا للآخر وخسروا: مكافأة صغيرة
  for (const u of t.seats) {
    if (u === uid || t.left[u] || lib.isAdmin(tx, u)) continue
    gameBonus(tx, u, PLAYED, "played", "كمّلت " + GAME_AR[t.kind] + " للآخر")
  }
  if (t.kind === "domino") {
    for (const h of tx.findRecordsByFilter("hands", "table = {:t}", "", 10, 0, { t: t.id })) { h.set("open", true); tx.save(h) }
  }
  save(tx, rec, t)
}

// ===== لودو =====
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47]
const LUCK_BONUS = [3, 16, 29, 42]
const LUCK_SKULL = [6, 19, 32, 45]
const absOf = (rel, off) => (off + rel - 1) % 52
const canMove = (p, d) => (p === 0 && d === 6) || (p > 0 && p + d <= 57)
function ludoMove(t, piece, d) {
  const me = t.turn
  const off = t.colors[me]
  const mine = t["p" + me].slice()
  const from = mine[piece]
  const to = from === 0 ? 1 : from + d
  const luck = t.mode === "luck" && to >= 1 && to <= 51
  const skull = luck && LUCK_SKULL.indexOf(absOf(to, off)) >= 0
  const bonus = luck && LUCK_BONUS.indexOf(absOf(to, off)) >= 0
  mine[piece] = skull ? 0 : to
  t["p" + me] = mine
  let hit = false
  if (to <= 51 && !skull) {
    const a = absOf(to, off)
    if (SAFE.indexOf(a) < 0) {
      t.seats.forEach((_, j) => {
        if (j === me) return
        const theirs = t["p" + j]
        const on = (p) => p >= 1 && p <= 51 && absOf(p, t.colors[j]) === a
        if (theirs.some(on)) { t["p" + j] = theirs.map((p) => (on(p) ? 0 : p)); hit = true }
      })
    }
  }
  const done = mine.every((p) => p === 57)
  const extra = d === 6 || to === 57 || hit || bonus
  t.last = { seat: me, piece, from, to, dice: d }
  t.phase = "roll"; t.turnAt = Date.now(); t.turn = extra || done ? me : nextSeat(t, me)
  return done
}

// ===== السلم والتعبان =====
const LADDERS = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 }
const SNAKES = { 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 }
const snTo = (o, d) => { if (o + d > 100) return o; const n = o + d; return LADDERS[n] || SNAKES[n] || n }

// ===== الدومينو =====
const X = (a, b) => Math.min(a, b) * 7 + Math.max(a, b)
const lo = (x) => Math.floor(x / 7)
const hi = (x) => x % 7
const pips = (x) => lo(x) + hi(x)
const ends = (chain) => (chain && chain.length ? [lo(chain[0]), hi(chain[chain.length - 1])] : null)
function sidesFor(x, chain) {
  const e = ends(chain)
  if (!e) return ["R"]
  const out = []
  if (lo(x) === e[0] || hi(x) === e[0]) out.push("L")
  if (lo(x) === e[1] || hi(x) === e[1]) out.push("R")
  if (out.length === 2 && e[0] === e[1]) return ["R"]
  return out
}
function orient(x, chain, side) {
  const e = ends(chain)
  if (!e) return lo(x) * 7 + hi(x)
  const a = lo(x), b = hi(x)
  if (side === "L") { const other = a === e[0] ? b : a; return other * 7 + e[0] }
  const other = a === e[1] ? b : a
  return e[1] * 7 + other
}
function hand(tx, t, uid) { return tx.findRecordById("hands", t.id + "_" + uid) }
// التوزيع: كل واحد ٧، والباقي للسحب (مخفي). اللي معاه أكبر دبل يبدأ
function deal(tx, rec, t) {
  const deck = []
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) deck.push(X(a, b))
  for (let i = deck.length - 1; i > 0; i--) { const j = rand(i + 1); const x = deck[i]; deck[i] = deck[j]; deck[j] = x }
  const n = t.seats.length
  let first = 0, best = -1
  t.seats.forEach((u, k) => {
    const tiles = deck.slice(k * 7, k * 7 + 7)
    tiles.forEach((x) => { if (lo(x) === hi(x) && lo(x) > best) { best = lo(x); first = k } })
    let h
    try { h = hand(tx, t, u) } catch (_) { h = new Record(tx.findCollectionByNameOrId("hands")); h.set("id", t.id + "_" + u) }
    h.set("owner", u); h.set("table", t.id); h.set("tiles", tiles); h.set("sum", tiles.reduce((s, x) => s + pips(x), 0)); h.set("open", false)
    tx.save(h)
    t["c" + k] = 7
  })
  rec.set("deck", deck.slice(n * 7))
  t.size = n; t.status = "playing"; t.turn = first; t.turnAt = Date.now(); t.next = n * 7; t.chain = t.chain || []; t.passes = 0
}

// ===== المسابقة التلقائية (السيرفر بيختار الأسئلة من quizbank.js) =====
const QUIZ_GAP_MS = 6 * 1000
const AUTO_QUIZ_ROUNDS = 5
function scrambleWord(word) {
  const letters = Array.from(word.replace(/\s+/g, ""))
  let s = letters
  for (let i = 0; i < 10 && s.join("") === letters.join(""); i++) {
    s = letters.slice()
    for (let j = s.length - 1; j > 0; j--) { const k = rand(j + 1); const x = s[j]; s[j] = s[k]; s[k] = x }
  }
  return s.join(" ")
}
function autoQuizRound(cur, n, total) {
  const B = require(`${__hooks}/quizbank.js`)
  const used = cur && Array.isArray(cur.used) ? cur.used.slice(-60) : []
  const types = ["emoji", "scramble", "proverb", "trivia"]
  const t = types[rand(types.length)]
  let pool = []
  B[t].forEach((q, i) => { if (used.indexOf(t + i) < 0) pool.push(i) })
  if (!pool.length) pool = B[t].map((_, i) => i)
  const i = pool[rand(pool.length)]
  const q = B[t][i]
  used.push(t + i)
  const prompt = t === "scramble" ? scrambleWord(q.p) : q.p
  const hint = t === "scramble" ? Array.from(q.p.replace(/\s+/g, "")).length + " حروف" : q.h
  return {
    type: t, prompt, hint, hashes: q.x, round: n, total, status: "open",
    startedBy: "kemetbot", startedByName: "شات كيمت", roundAt: Date.now(),
    answer: "", winner: "", winnerName: "", solvedAt: null, auto: true, used,
  }
}

module.exports = {
  WELCOME, GUEST_WELCOME, FREE_LEVELS, freeLevel, freeMul, sc, dailyAfter, DAILY_AFTER_MAX, memberBonus, QUIZ_GAP_MS, AUTO_QUIZ_ROUNDS, autoQuizRound, FEES, DAILY, FREE_WIN, PLAYED, GAMES_CAP, VOICE_MIN, VOICE_COINS, QUIZ_COINS, TURN_MS, DOMINO_TURN_MS, ROUND_MS, GAME_AR, dayNum, dayOf, weekKey, rand,
  wallet, addCoins, gameBonus, load, save, nextSeat, colorsFor, startPos, seatOf, myTurn, refund, potOf, finish,
  canMove, ludoMove, snTo, lo, hi, pips, sidesFor, orient, hand, deal,
}
