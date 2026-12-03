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
  const bet = parseInt(b.bet, 10)
  if (!(bet > 0 && bet <= M.MAX_BET)) lib.fail("الرهان من ١٠ لـ ٥٠٠ كوين")
  if (L.playsToday(e.app, me.id) >= L.DAY_PLAYS) lib.fail("لعبت كتير النهارده 😅 تعالى بكرة")
  const d = M.today(e.app, me.id)
  if (-d.net + bet > M.DAY_LOSS) lib.fail("وصلت لأقصى خسارة النهارده (١٠٠٬٠٠٠ كوين) — ارتاح وتعالى بكرة 🌙")
  let res
  try { res = L.play(game, String(b.pick == null ? "" : b.pick)) } catch (err) { lib.fail(String(err.message || err)) }
  const x = game === "fish" ? (res.r.caught ? res.fx : 0) : res.x
  const won = Math.floor(bet * x)
  let out = {}
  e.app.runInTransaction((tx) => {
    const g = require(`${__hooks}/gamelib.js`)
    L.spend(tx, me.id, bet, "luck", L.AR[game])
    if (won > 0) L.win(tx, me.id, won)
    const w = g.wallet(tx, me.id)
    M.log(tx, me.id, me.getString("name"), String(b.room || "").slice(0, 40), game, bet, won, { r: res.r, pick: b.pick, x })
    out = { r: res.r, x, win: won, coins: w.getInt("coins"), lucky: w.getInt("lucky") }
  })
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
  })
}, $apis.requireAuth("users"))
