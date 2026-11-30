/// <reference path="../pb_data/types.d.ts" />
// 🎮 ألعاب الغرفة (الحسبة كلها هنا على السيرفر)

// 🎲 الزهر: زهرتين، صغير (٢–٦) ولا كبير (٨–١٢) — ٧ البيت بيكسب. الكسبان بياخد الضعف
routerAdd("POST", "/api/kemet/mini/dice", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const M = require(`${__hooks}/minilib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const bet = parseInt(b.bet, 10)
  const pick = b.pick === "big" ? "big" : "small"
  M.check(e.app, me.id, bet)
  const d1 = M.rnd(6) + 1, d2 = M.rnd(6) + 1, sum = d1 + d2
  const won = (pick === "small" && sum <= 6) || (pick === "big" && sum >= 8)
  const win = won ? bet * 2 : 0
  let coins = 0
  e.app.runInTransaction((tx) => {
    g.addCoins(tx, me.id, -bet, "mini", "🎲 رهان الزهر")
    if (win) coins = g.addCoins(tx, me.id, win, "mini", "🎲 كسبت في الزهر")
    else coins = g.wallet(tx, me.id).getInt("coins")
    M.log(tx, me.id, me.getString("name"), String(b.room || ""), "dice", bet, win, { d: [d1, d2], pick })
  })
  return e.json(200, { d: [d1, d2], sum, won, win, coins })
}, $apis.requireAuth("users"))

// 🎡 عجلة الحظ الفرعونية: اللفّة بـ ٥٠ كوين
routerAdd("POST", "/api/kemet/mini/wheel", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const M = require(`${__hooks}/minilib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const bet = M.WHEEL_COST
  M.check(e.app, me.id, bet)
  const total = M.WHEEL.reduce((a, s) => a + s.w, 0)
  let r = M.rnd(total), i = 0
  while (r >= M.WHEEL[i].w) { r -= M.WHEEL[i].w; i++ }
  const win = Math.round(bet * M.WHEEL[i].x)
  let coins = 0
  e.app.runInTransaction((tx) => {
    g.addCoins(tx, me.id, -bet, "mini", "🎡 لفّة عجلة الحظ")
    if (win) coins = g.addCoins(tx, me.id, win, "mini", "🎡 عجلة الحظ: " + M.WHEEL[i].label)
    else coins = g.wallet(tx, me.id).getInt("coins")
    M.log(tx, me.id, me.getString("name"), String(b.room || ""), "wheel", bet, win, { slot: i })
  })
  return e.json(200, { slot: i, win, coins })
}, $apis.requireAuth("users"))

// حدودي النهارده
routerAdd("GET", "/api/kemet/mini/me", (e) => {
  const M = require(`${__hooks}/minilib.js`)
  const d = M.today(e.app, e.auth.id)
  return e.json(200, { net: d.net, plays: d.n, maxLoss: M.DAY_LOSS, maxPlays: M.DAY_PLAYS, bets: M.BETS, wheelCost: M.WHEEL_COST, wheel: M.WHEEL.map((s) => s.label) })
}, $apis.requireAuth("users"))

// ✊✋✌️ حجر ورقة مقص: تفتح تحدي في الغرفة برهان واختيارك مستخبي، وأول حد يقبل بيلعب
routerAdd("POST", "/api/kemet/mini/mora", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const g = require(`${__hooks}/gamelib.js`)
  const M = require(`${__hooks}/minilib.js`)
  const me = e.auth
  if (me.getBool("guest")) lib.forbid("سجّل حسابك الأول علشان تلعب")
  if (lib.appBanned(e.app, me.id)) lib.forbid("حسابك محظور")
  const b = e.requestInfo().body || {}
  const HANDS = ["rock", "paper", "scissors"]
  const action = String(b.action || "")
  const hand = String(b.hand || "")
  if (action === "open") {
    const bet = parseInt(b.bet, 10)
    if (HANDS.indexOf(hand) < 0) lib.fail("اختار حجر ولا ورقة ولا مقص")
    M.check(e.app, me.id, bet)
    if (e.app.countRecords("moras", $dbx.exp("a = {:a} AND status = 'open'", { a: me.id })) >= 1) lib.fail("عندك تحدي مفتوح بالفعل")
    let id = ""
    e.app.runInTransaction((tx) => {
      g.addCoins(tx, me.id, -bet, "mini", "✊ رهان حجر ورقة مقص")
      const r = new Record(tx.findCollectionByNameOrId("moras"))
      r.set("room", String(b.room || "")); r.set("a", me.id); r.set("aName", me.getString("name")); r.set("ah", hand)
      r.set("bet", bet); r.set("status", "open")
      tx.save(r); id = r.id
    })
    return e.json(200, { id })
  }
  if (action === "cancel") {
    e.app.runInTransaction((tx) => {
      let r = null
      try { r = tx.findRecordById("moras", String(b.id || "")) } catch (_) { lib.fail("التحدي مش موجود") }
      if (r.getString("a") !== me.id || r.getString("status") !== "open") lib.forbid()
      r.set("status", "cancel"); tx.save(r)
      g.addCoins(tx, me.id, r.getInt("bet"), "mini", "↩️ رجوع رهان حجر ورقة مقص")
    })
    return e.json(200, { ok: true })
  }
  if (action === "accept") {
    if (HANDS.indexOf(hand) < 0) lib.fail("اختار حجر ولا ورقة ولا مقص")
    let out = {}
    e.app.runInTransaction((tx) => {
      let r = null
      try { r = tx.findRecordById("moras", String(b.id || "")) } catch (_) { lib.fail("التحدي مش موجود") }
      if (r.getString("status") !== "open") lib.fail("حد سبقك وقبل التحدي")
      if (r.getString("a") === me.id) lib.fail("مينفعش تقبل تحديك")
      const bet = r.getInt("bet")
      M.check(tx, me.id, bet)
      g.addCoins(tx, me.id, -bet, "mini", "✊ رهان حجر ورقة مقص")
      const ah = r.getString("ah")
      const beats = { rock: "scissors", paper: "rock", scissors: "paper" }
      let winner = ""
      if (beats[ah] === hand) winner = r.getString("a")
      else if (beats[hand] === ah) winner = me.id
      if (winner) g.addCoins(tx, winner, bet * 2, "mini", "🏆 كسبت حجر ورقة مقص")
      else { g.addCoins(tx, r.getString("a"), bet, "mini", "🤝 تعادل حجر ورقة مقص"); g.addCoins(tx, me.id, bet, "mini", "🤝 تعادل حجر ورقة مقص") }
      r.set("b", me.id); r.set("bName", me.getString("name")); r.set("bh", hand); r.set("aShow", ah)
      r.set("status", "done"); r.set("winner", winner || "tie")
      tx.save(r)
      const aWin = winner === r.getString("a") ? bet * 2 : winner ? 0 : bet
      const bWin = winner === me.id ? bet * 2 : winner ? 0 : bet
      M.log(tx, r.getString("a"), r.getString("aName"), r.getString("room"), "mora", bet, aWin, { vs: me.getString("name"), me: ah, them: hand })
      M.log(tx, me.id, me.getString("name"), r.getString("room"), "mora", bet, bWin, { vs: r.getString("aName"), me: hand, them: ah })
      out = { a: ah, b: hand, winner: winner || "tie", bet }
    })
    return e.json(200, out)
  }
  lib.fail("حركة غلط")
}, $apis.requireAuth("users"))

// كل ١٠ دقايق: التحديات اللي محدش قبلها بعد ٣٠ دقيقة بترجع فلوسها
cronAdd("kemetMoraExpire", "*/10 * * * *", () => {
  const g = require(`${__hooks}/gamelib.js`)
  const cut = new Date(Date.now() - 30 * 60000).toISOString().replace("T", " ")
  for (const r of $app.findRecordsByFilter("moras", "status = 'open' && created < {:c}", "", 200, 0, { c: cut })) {
    try {
      $app.runInTransaction((tx) => {
        const x = tx.findRecordById("moras", r.id)
        if (x.getString("status") !== "open") return
        x.set("status", "expired"); tx.save(x)
        g.addCoins(tx, x.getString("a"), x.getInt("bet"), "mini", "↩️ رجوع رهان (محدش قبل التحدي)")
      })
    } catch (err) { console.log("mora expire: " + err) }
  }
})
