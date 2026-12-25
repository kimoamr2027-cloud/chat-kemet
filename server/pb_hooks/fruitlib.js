// 🍇 فروت رويال (GAME 006) — جولة واحدة مشتركة لكل الأعضاء كل ٣٠ ثانية: ٢٠ ثانية رهان ← العجلة بتلف ← النتيجة
// - الرهان بالكوينز (كوينز الحظ الأول وبعدين العادية) زي باقي ألعاب الحظ بالظبط، والمكسب «كوينز حظ»
//   (بتتصرف في الألعاب والهدايا بس، ومابتدّيش اللي بيستلم الهدية نسبة) — lucklib.spend / lucklib.win
// - النتيجة بتتحدد على السيرفر بعشوائية آمنة لحظة ما الرهان يقفل، ومش متخزنة قبلها في أي مكان
// - الرهانات الشغالة: owner_kv/fruit (مقفولة على السيرفر). آخر النتايج والفايزين: config/fruit (للكل)
// - نسبة المكسب والإيقاف وأقصى مكسب: من «مكسب وخسارة الألعاب» (luckeconomylib، اسم اللعبة fruit)
// - الحدود: أقصى رهان في الجولة ٥٠٠، وأقصى خسارة في اليوم ١٠٠ ألف (نفس حدود ألعاب الحظ)، و٣٠٠ جولة في اليوم
const GAME_ID = "fruit-royale", ECO = "fruit"
const CYCLE = 30000, BET_MS = 20000, SPIN_MS = 6000, GRACE = 400
const EPOCH = 1767225600000 // ٢٠٢٦-٠١-٠١ — رقم الجولة = الوقت من هنا ÷ ٣٠ ثانية
// الفواكه بالترتيب على العجلة (مع عقارب الساعة من فوق). الفرصة = ١ ÷ المضاعف (متوزعة)، فكل فاكهة بترجع نفس النسبة
// المتوقع يرجع للاعب ≈ ٩٢٫٣٪ قبل نسبة المكسب (قريب من عجلة الأسد ٩٠٫٤٪)
const FRUITS = ["cherries", "strawberry", "apple", "grapes", "orange", "pineapple", "banana", "watermelon"]
const X = { cherries: 5, apple: 5, orange: 5, banana: 5, strawberry: 8, grapes: 12, pineapple: 20, watermelon: 40 }
const CHIPS = [10, 50, 100]
const MAX_ROUND = 500, DAY_ROUNDS = 300, MAX_PLAYERS = 120, KEEP_RES = 40, BET_GAP = 120
const AR = { cherries: "كريز", strawberry: "فراولة", apple: "تفاح", grapes: "عنب", orange: "برتقان", pineapple: "أناناس", banana: "موز", watermelon: "بطيخ" }

function lib() { return require(`${__hooks}/lib.js`) }
function O() { return require(`${__hooks}/ownerlib.js`) }
function L() { return require(`${__hooks}/lucklib.js`) }
function M() { return require(`${__hooks}/minilib.js`) }
function LE() { return require(`${__hooks}/luckeconomylib.js`) }
function SR() { return require(`${__hooks}/securerand.js`) }
function readCfg(app, id) { try { return lib().readJSON(app.findRecordById("config", id), "data") || {} } catch (_) { return {} } }
function writeCfg(app, id, data) {
  let rec = null
  try { rec = app.findRecordById("config", id) } catch (_) {}
  if (!rec) { rec = new Record(app.findCollectionByNameOrId("config")); rec.set("id", id) }
  rec.set("data", data)
  app.save(rec)
}
const theoretical = () => { const s = FRUITS.reduce((a, f) => a + 1 / X[f], 0); return Math.round(10000 / s) / 100 }
function roundAt(ms) {
  const k = Math.floor((ms - EPOCH) / CYCLE), t = ms - EPOCH - k * CYCLE
  return { k, t, phase: t < BET_MS ? "bet" : t < BET_MS + SPIN_MS ? "spin" : "show", start: EPOCH + k * CYCLE, close: EPOCH + k * CYCLE + BET_MS, end: EPOCH + (k + 1) * CYCLE }
}
function draw() {
  const ws = FRUITS.map((f) => 1 / X[f]), sum = ws.reduce((a, b) => a + b, 0)
  let r = SR().random() * sum, i = 0
  while (i < ws.length - 1 && r >= ws[i]) { r -= ws[i]; i++ }
  return FRUITS[i]
}
function gate(app, uid) {
  const admin = lib().isAdmin(app, uid)
  const G = require(`${__hooks}/gamecenterlib.js`)
  const g = G.gameCfg(G.cfg(app), GAME_ID)
  if (!admin) {
    if (g.maint) lib().fail("اللعبة في صيانة دلوقتي، جرب كمان شوية 🛠")
    if (!g.on) lib().fail("اللعبة مش متاحة دلوقتي")
  }
  return admin
}
function roundsToday(app, uid) {
  const t = new Date(require(`${__hooks}/partylib.js`).dayStart()).toISOString().replace("T", " ")
  return app.countRecords("miniplays", $dbx.exp("uid = {:u} AND created >= {:t} AND game = 'fruit'", { u: uid, t }))
}

// بيحدد نتيجة الجولات اللي الرهان فيها قفل، وبيصرف المكاسب مرة واحدة بس (كل ده جوه transaction واحدة)
function settle(tx, now) {
  const cur = roundAt(now)
  const st = O().kv(tx, "fruit"), pub = readCfg(tx, "fruit")
  st.rounds = st.rounds || {}
  pub.res = Array.isArray(pub.res) ? pub.res : []
  let changed = false
  const has = (k) => pub.res.some((r) => r.k === k)
  // الجولة الحالية: لو الرهان قفل ولسه مالهاش نتيجة → نسحب دلوقتي
  const ks = Object.keys(st.rounds).map(Number)
  if (cur.phase !== "bet") ks.push(cur.k)
  ks.filter((k, i, a) => a.indexOf(k) === i).sort((a, b) => a - b).forEach((k) => {
    if (k > cur.k || (k === cur.k && cur.phase === "bet")) return
    let res = pub.res.find((r) => r.k === k)
    if (!res) { res = { k, f: draw(), w: [], n: 0, at: EPOCH + k * CYCLE + BET_MS }; pub.res.push(res); changed = true }
    const rd = st.rounds[k]
    if (!rd) return
    // الصرف
    const eco = LE().terms(tx, ECO, res.at)
    const winners = []
    for (const uid in rd.bets) {
      const b = rd.bets[uid], bet = FRUITS.reduce((a, f) => a + (b[f] || 0), 0)
      if (!(bet > 0)) continue
      const won = b[res.f] ? LE().final(Math.floor(b[res.f] * X[res.f]), eco) : 0
      if (won > 0) { L().win(tx, uid, won); winners.push({ u: uid, name: rd.names[uid] || "", n: won }) }
      M().log(tx, uid, rd.names[uid] || "", rd.rooms[uid] || "", "fruit", bet, won, { k, f: res.f, bets: b, x: won / bet, h: eco.happy ? 1 : 0 })
      if (won > 0) {
        try {
          const J = require(`${__hooks}/jackpotlib.js`)
          if (won >= J.FEED_GAME_WIN && won / bet >= J.FEED_GAME_X) J.feed(tx, { kind: "game", uid, name: rd.names[uid] || "", room: rd.rooms[uid] || "", game: "fruit", x: Math.round((won / bet) * 10) / 10, amount: won })
        } catch (_) {}
      }
    }
    winners.sort((a, b) => b.n - a.n)
    res.w = winners.slice(0, 5); res.n = Object.keys(rd.bets).length
    delete st.rounds[k]
    changed = true
  })
  if (changed) {
    pub.res = pub.res.filter((r, i, a) => a.findIndex((x) => x.k === r.k) === i).sort((a, b) => a.k - b.k).slice(-KEEP_RES)
    writeCfg(tx, "fruit", pub)
    O().setKv(tx, "fruit", st)
  }
  return { st, pub, cur }
}
// أي طلب بيعدّي هنا: لو فيه حاجة محتاجة تتحسم بنكتب، غير كده قراية بس
function needSettle(app, now) {
  const cur = roundAt(now), st = O().kv(app, "fruit"), pub = readCfg(app, "fruit")
  const res = Array.isArray(pub.res) ? pub.res : []
  if (cur.phase !== "bet" && !res.some((r) => r.k === cur.k)) return true
  return Object.keys(st.rounds || {}).some((k) => Number(k) < cur.k || (Number(k) === cur.k && cur.phase !== "bet"))
}
function tick(app, now) {
  if (!needSettle(app, now)) return
  app.runInTransaction((tx) => { settle(tx, now) })
}

// الحالة: الجولة، رهاني، مجموع الرهانات على كل فاكهة (من غير أسامي)، آخر النتايج، رصيدي
function state(app, uid, now) {
  tick(app, now)
  const cur = roundAt(now), st = O().kv(app, "fruit"), pub = readCfg(app, "fruit")
  const rd = (st.rounds || {})[cur.k]
  const pot = {}; FRUITS.forEach((f) => { pot[f] = 0 })
  let players = 0
  if (rd) for (const u in rd.bets) { players++; FRUITS.forEach((f) => { pot[f] += rd.bets[u][f] || 0 }) }
  const res = (pub.res || []).slice()
  const curRes = cur.phase !== "bet" ? res.find((r) => r.k === cur.k) || null : null
  const w = require(`${__hooks}/gamelib.js`).wallet(app, uid)
  // جولتي اللي فاتت (لو كنت مراهن فيها) علشان أشوف كسبت كام
  return {
    now, k: cur.k, phase: cur.phase, start: cur.start, close: cur.close, end: cur.end,
    mine: rd && rd.bets[uid] ? rd.bets[uid] : {}, pot, players,
    res: curRes, last: res.filter((r) => r.k < cur.k || (r.k === cur.k && cur.phase === "show")).slice(-12).reverse().map((r) => ({ k: r.k, f: r.f })),
    winners: curRes ? curRes.w : [],
    coins: w.getInt("coins"), lucky: w.getInt("lucky"),
    cfg: { fruits: FRUITS, x: X, chips: CHIPS, max: MAX_ROUND, cycle: CYCLE, bet: BET_MS, spin: SPIN_MS },
  }
}
// نتيجتي في جولة معينة (بعد الصرف)
function myRound(app, uid, k) {
  const rows = app.findRecordsByFilter("miniplays", "uid = {:u} && game = 'fruit'", "-created", 5, 0, { u: uid })
  const r = rows.find((x) => { try { return lib().readJSON(x, "detail").k === k } catch (_) { return false } })
  return r ? { bet: r.getInt("bet"), win: r.getInt("win") } : null
}

function bet(app, me, body, now) {
  const b = body || {}, uid = me.id
  const f = String(b.f || ""), amt = parseInt(b.n, 10), room = String(b.room || "").slice(0, 40)
  if (FRUITS.indexOf(f) < 0) lib().fail("اختار فاكهة")
  if (CHIPS.indexOf(amt) < 0) lib().fail("اختار قيمة الرهان")
  const eco = LE().terms(app, ECO)
  if (!eco.enabled) lib().fail("اللعبة متوقفة دلوقتي")
  // منع الضغط المتكرر
  const rk = "fruitrl:" + uid, last = Number($app.store().get(rk) || 0)
  if (now - last < BET_GAP) lib().fail("بالراحة شوية 🙂")
  $app.store().set(rk, String(now))
  const cur = roundAt(now)
  if (cur.phase !== "bet" || cur.t > BET_MS - GRACE) lib().fail("الرهان قفل — استنى الجولة الجاية")
  if (b.k != null && Number(b.k) !== cur.k) lib().fail("الجولة دي خلصت")
  tick(app, now)
  let out
  app.runInTransaction((tx) => {
    const st = O().kv(tx, "fruit")
    st.rounds = st.rounds || {}
    const rd = st.rounds[cur.k] || { bets: {}, names: {}, rooms: {} }
    const mine = rd.bets[uid] || {}
    const total = FRUITS.reduce((a, x) => a + (mine[x] || 0), 0)
    if (total + amt > MAX_ROUND) lib().fail(`أقصى رهان في الجولة ${require(`${__hooks}/cu.js`).c(MAX_ROUND)} كوين`)
    if (!rd.bets[uid]) {
      if (Object.keys(rd.bets).length >= MAX_PLAYERS) lib().fail("الجولة زحمة، استنى الجولة الجاية")
      if (roundsToday(tx, uid) >= DAY_ROUNDS) lib().fail("لعبت كتير النهارده 😅 تعالى بكرة")
    }
    // أقصى خسارة في اليوم (اللي اتلعب قبل كده + رهانات الجولة دي)
    const d = M().today(tx, uid)
    if (-d.net + total + amt > M().DAY_LOSS) lib().fail("وصلت لأقصى خسارة النهارده (3,000,000 كوين) — ارتاح وتعالى بكرة 🌙")
    L().spend(tx, uid, amt, "luck", "🍇 فروت رويال")
    mine[f] = (mine[f] || 0) + amt
    rd.bets[uid] = mine; rd.names[uid] = me.getString("name").slice(0, 30); if (room) rd.rooms[uid] = room
    st.rounds[cur.k] = rd
    O().setKv(tx, "fruit", st)
    const w = require(`${__hooks}/gamelib.js`).wallet(tx, uid)
    out = { k: cur.k, mine, coins: w.getInt("coins"), lucky: w.getInt("lucky") }
  })
  return out
}

// ===== الإدارة =====
function admin(app) {
  tick(app, Date.now())
  const t = new Date(require(`${__hooks}/partylib.js`).dayStart()).toISOString().replace("T", " ")
  const rows = arrayOf(new DynamicModel({ bet: 0, win: 0, n: 0, u: 0 }))
  app.db().newQuery("SELECT COALESCE(SUM(bet),0) AS bet, COALESCE(SUM(win),0) AS win, COUNT(*) AS n, COUNT(DISTINCT uid) AS u FROM miniplays WHERE game = 'fruit' AND created >= {:t}").bind({ t }).all(rows)
  const pub = readCfg(app, "fruit"), counts = {}
  FRUITS.forEach((f) => { counts[f] = 0 })
  ;(pub.res || []).forEach((r) => { counts[r.f]++ })
  const eco = LE().terms(app, ECO)
  return { today: rows[0], last: (pub.res || []).slice(-20).reverse(), counts, x: X, fruits: FRUITS, base: theoretical(), eco: { enabled: eco.enabled, pay: eco.pay, happy: eco.happy, maxWin: eco.maxWin }, limits: { max: MAX_ROUND, day: DAY_ROUNDS, chips: CHIPS } }
}

module.exports = { GAME_ID, FRUITS, X, CHIPS, CYCLE, BET_MS, SPIN_MS, EPOCH, MAX_ROUND, AR, roundAt, theoretical, gate, state, bet, myRound, tick, settle, admin }
