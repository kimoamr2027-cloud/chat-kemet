/// <reference path="../pb_data/types.d.ts" />
// 🍀 مركز النشاط: لعبة واحدة = طلب واحد، والنتيجة من السيرفر

routerAdd("POST", "/api/kemet/luck/play", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const M = require(`${__hooks}/minilib.js`)
  const L = require(`${__hooks}/lucklib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const game = String(b.game || "")
  if (L.GAMES.indexOf(game) < 0) lib.fail("لعبة مش موجودة")
  // 🎮 ألعاب مركز الألعاب: مقفولة لو واقفة أو في صيانة (الأدمن يقدر يجرب)
  require(`${__hooks}/gamecenterlib.js`).check(e.app, game, lib.isAdmin(e.app, me.id))
  // 📊 مكسب وخسارة الألعاب: اللعبة متوقفة؟ ونسبة المكسب كام؟ (١٠٠٪ = زي ما هي)
  const LE = require(`${__hooks}/luckeconomylib.js`)
  const eco = LE.terms(e.app, game)
  if (!eco.enabled) lib.fail("اللعبة متوقفة دلوقتي")
  // 🦁 عجلة الأسد: ممكن تراهن على كذا أكلة في نفس اللفة { bets: { "رقم الأكلة": المبلغ } } والمجموع لحد ٥٠٠
  let lionBets = null
  if (game === "lion" && b.bets && typeof b.bets === "object") {
    lionBets = {}
    for (const k in b.bets) {
      const i = parseInt(k, 10), v = parseInt(b.bets[k], 10)
      if (!(i >= 0 && i < L.LION_X.length) || String(i) !== String(k)) lib.fail("اختار أكلة")
      if (!(v > 0)) lib.fail("الرهان غلط")
      lionBets[i] = v
    }
    if (!Object.keys(lionBets).length) lib.fail("حط رهانك على أكلة")
  }
  // 💎 لاكي جيمز: الإعدادات من لوحة الإدارة (gemslib.js) — نسخة ثابتة للفة دي
  const G = game === "gems" ? require(`${__hooks}/gemslib.js`) : null
  const gc = G ? G.cur(e.app) : null
  // 🎁 لفة مجانية: من غير خصم، بقيمة الرهان اللي الإدارة حددتها، والمكسب كوينز حظ
  const free = !!G && b.free === true
  if (free && !gc.freeOn) lib.fail("اللفات المجانية مش متاحة دلوقتي")
  const bet = free ? gc.freeBet : lionBets ? Object.keys(lionBets).reduce((a, k) => a + lionBets[k], 0) : parseInt(b.bet, 10)
  // رقم مميز للفة: لو الطلب اتبعت تاني (النت قطع) بيرجع نفس النتيجة من غير خصم تاني
  const nonce = G && /^[A-Za-z0-9-]{8,64}$/.test(String(b.nonce || "")) ? String(b.nonce) : ""
  const dupOf = (app) => {
    if (!nonce) return null
    try {
      const rec = app.findFirstRecordByFilter("miniplays", "uid = {:u} && (game = 'gems' || game = 'gemsfree') && created >= {:t} && detail ~ {:n}", { u: me.id, t: new Date(Date.now() - 86400000).toISOString().replace("T", " "), n: '"n":"' + nonce + '"' })
      const d = lib.readJSON(rec, "detail") || {}
      return d.n === nonce ? { rec, d } : null
    } catch (_) { return null }
  }
  const dupOut = (app, x) => { const w = require(`${__hooks}/gamelib.js`).wallet(app, me.id); return { r: x.d.r, x: x.d.x, win: x.rec.getInt("win"), coins: w.getInt("coins"), lucky: w.getInt("lucky"), dup: true } }
  if (nonce) { const x = dupOf(e.app); if (x) return e.json(200, dupOut(e.app, x)) }
  if (free) {
    if (!G.freeSpinAllowed(e.app, me.id, gc)) lib.fail("خلّصت لفاتك المجانية النهارده 🎁 تعالى بكرة")
  } else if (G) {
    try { G.check(e.app, me.id, bet, gc) } catch (err) { G.noteFail(e.app); throw err }
  } else if (!(bet > 0 && bet <= M.MAX_BET)) lib.fail(lionBets ? "مجموع الرهان في اللفة لحد 15,000 كوين" : "الرهان من 300 لـ 15,000 كوين")
  if (!free && L.playsToday(e.app, me.id) >= L.DAY_PLAYS) lib.fail("لعبت كتير النهارده 😅 تعالى بكرة")
  const d = M.today(e.app, me.id)
  if (!free && -d.net + bet > M.DAY_LOSS) lib.fail("وصلت لأقصى خسارة النهارده (3,000,000 كوين) — ارتاح وتعالى بكرة 🌙")
  let res
  try { res = G ? G.spin(gc) : L.play(game, lionBets ? "0" : String(b.pick == null ? "" : b.pick)) } catch (err) { lib.fail(String(err.message || err)) }
  let x = game === "fish" ? (res.r.caught ? res.fx : 0) : res.x
  let won = LE.final(Math.floor(bet * x), eco)
  if (lionBets) {
    const s = res.r.slot
    won = s >= 0 && lionBets[s] ? LE.final(Math.floor(lionBets[s] * L.LION_X[s]), eco) : 0
  }
  if (lionBets || eco.pay !== 100 || eco.maxWin) x = won / bet
  let out = {}
  try {
  e.app.runInTransaction((tx) => {
    const g = require(`${__hooks}/gamelib.js`)
    // نفس الرقم المميز وصل في نفس اللحظة: الكتابة في السيرفر بالدور، فالتاني بيلاقي الأول ويرجّع نتيجته
    if (nonce) { const x = dupOf(tx); if (x) { out = dupOut(tx, x); return } }
    if (free) {
      // العدّ تاني جوه الـ transaction (الكتابة بالدور) علشان مفيش لفة مجانية زيادة
      if (!G.freeSpinAllowed(tx, me.id, gc)) lib.fail("خلّصت لفاتك المجانية النهارده 🎁 تعالى بكرة")
      if (won > 0) L.winGame(tx, me.id, won, "مكسب " + game)
      const w = g.wallet(tx, me.id)
      M.log(tx, me.id, me.getString("name"), String(b.room || "").slice(0, 40), "gemsfree", 0, won, Object.assign({ k: "spin", bet, r: res.r, x, cfg: gc.rev }, nonce ? { n: nonce } : {}))
      out = { r: res.r, x, win: won, coins: w.getInt("coins"), lucky: w.getInt("lucky"), free: true }
      return
    }
    L.spendGame(tx, me.id, bet, "luck", L.AR[game])
    if (won > 0) L.winGame(tx, me.id, won, "مكسب " + game)
    const w = g.wallet(tx, me.id)
    M.log(tx, me.id, me.getString("name"), String(b.room || "").slice(0, 40), game, bet, won, Object.assign({ r: res.r, pick: lionBets || b.pick, x, h: eco.happy ? 1 : 0 }, G ? Object.assign({ cfg: gc.rev }, nonce ? { n: nonce } : {}) : {}))
    out = { r: res.r, x, win: won, coins: w.getInt("coins"), lucky: w.getInt("lucky") }
  })
  } catch (err) { if (G && !free) G.noteFail(e.app); throw err }
  if (out.dup) return e.json(200, out)
  // 📣 مكسب كبير: يتعلن في شريط مكاسب الحظ للكل
  try {
    const J = require(`${__hooks}/jackpotlib.js`)
    if (won >= J.FEED_GAME_WIN && x >= J.FEED_GAME_X) J.feed(e.app, { kind: "game", uid: me.id, name: me.getString("name"), room: String(b.room || "").slice(0, 40), game, x: Math.round(x * 10) / 10, amount: won })
  } catch (_) {}
  return e.json(200, out)
}, $apis.requireAuth("users"))

routerAdd("GET", "/api/kemet/luck/me", (e) => {
  const M = require(`${__hooks}/minilib.js`)
  const L = require(`${__hooks}/lucklib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  let w = null
  e.app.runInTransaction((tx) => { w = g.wallet(tx, e.auth.id) })
  const d = M.today(e.app, e.auth.id)
  return e.json(200, {
    coins: w.getInt("coins"), lucky: w.getInt("lucky"), net: d.net, plays: L.playsToday(e.app, e.auth.id),
    maxPlays: L.DAY_PLAYS, maxLoss: M.DAY_LOSS, bets: M.BETS, lion: L.LION_X, chariotX: L.CHARIOT_X,
    lgiftLeft: Math.max(0, L.LGIFT_DAY - L.lgiftToday(e.app, e.auth.id)),
    // الألعاب اللي الإدارة موقفاها (بتستخبى من القايمة)
    off: (() => { const LE = require(`${__hooks}/luckeconomylib.js`); const s = LE.read(e.app).data.games; return LE.KEYS.filter((k) => !s[k].enabled) })(),
  })
}, $apis.requireAuth("users"))

// 🦁 عجلة الأسد: آخر ١٠ لفات ليك + أكتر ٣ كسبوا فيها النهارده
routerAdd("GET", "/api/kemet/luck/lion", (e) => {
  const t = new Date(require(`${__hooks}/partylib.js`).dayStart()).toISOString().replace("T", " ")
  const last = arrayOf(new DynamicModel({ detail: "" }))
  e.app.db().newQuery("SELECT detail FROM miniplays WHERE uid = {:u} AND game = 'lion' ORDER BY created DESC LIMIT 10").bind({ u: e.auth.id }).all(last)
  const top = arrayOf(new DynamicModel({ uid: "", name: "", won: 0, bet: 0 }))
  e.app.db().newQuery("SELECT uid, MAX(name) AS name, SUM(win) AS won, SUM(bet) AS bet FROM miniplays WHERE game = 'lion' AND created >= {:t} AND win > 0 GROUP BY uid ORDER BY won DESC LIMIT 3").bind({ t }).all(top)
  const slots = last.map((r) => { try { const d = JSON.parse(r.detail); return d && d.r ? d.r.slot : null } catch (_) { return null } }).filter((v) => v != null)
  return e.json(200, { last: slots, top: top.map((r) => ({ uid: r.uid, name: r.name, won: r.won, bet: r.bet })) })
}, $apis.requireAuth("users"))
