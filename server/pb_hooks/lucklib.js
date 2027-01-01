// 🍀 مركز النشاط: ألعاب الحظ الجديدة (الحسبة كلها هنا على السيرفر)
// الكوينز اللي بتكسبها هنا «كوينز حظ» مقفولة: بتتصرف في الهدايا بس (رهان الألعاب من الكوينز العادية بس)،
// ومابتدّيش اللي بيستلم الهدية نسبة (يعني مش بتتحسب في أرباح المضيف).
const SR = require(`${__hooks}/securerand.js`) // عشوائية آمنة (crypto) بدل Math.random
const DAY_PLAYS = 300
const GAMES = ["chariot", "number", "horus", "lion", "roulette", "slots", "fish", "gems"]
const AR = { chariot: "🏇 سباق العربات", number: "🔢 رقم الحظ", horus: "🦅 حورس ولا أنوبيس", lion: "🦁 عجلة الأسد", roulette: "🎯 روليت كيمت", slots: "🎰 سلوت الكنوز", fish: "🐟 صيد النيل", gems: "💎 لاكي جيمز", lgift: "🍀 الهدية المحظوظة" }

const rnd = (n) => Math.floor(SR.random() * n)
function weighted(ws) {
  let r = SR.random() * ws.reduce((a, b) => a + b, 0), i = 0
  while (r >= ws[i]) { r -= ws[i]; i++ }
  return i
}

// 🏇 ٥ عربات، كل واحدة فرصتها ١ من ٥، الكسبانة بـ ×٤٫٥
const CHARIOTS = 5, CHARIOT_X = 4.5
// 🦁 ٨ أكلات حوالين الأسد، والفرصة على قد المضاعف — و٧٪ الأسد بياكل الكل
const LION_X = [5, 5, 5, 5, 10, 15, 25, 45]
const LION_ROAR = 0.07
// 🎰 ٧ رموز: جعران، عنخ، عين حورس، هرم، قطة، تاج، الفرعون
const SLOT_W = [30, 24, 18, 12, 8, 5, 3]
const SLOT_3 = [5, 10, 15, 25, 50, 120, 400]
const SLOT_2 = [1, 1, 1.5, 2, 3, 4, 6]
// 💎 لاكي جيمز: ٥ بكرات × ٣ صفوف و٥ خطوط ثابتة. الرهان بيتقسم على الخطوط بالتساوي
// الرموز من الأرخص للأغلى: كريز، بطيخ، عنب، جرس، نجمة، ياقوت، تاج، ألماسة
// الخط بيكسب لو أول ٣ أو ٤ أو ٥ رموز من الشمال زي بعض. المتوقع يرجع للاعب ≈ ٨٥٪ (قريب من سلوت الكنوز ٨٦٪)
const GEMS_W = [30, 25, 18, 12, 7, 4, 2.6, 1.4]
const GEMS_3 = [6, 10, 16, 25, 40, 60, 100, 200]
const GEMS_4 = [20, 30, 50, 80, 120, 250, 500, 1000]
const GEMS_5 = [50, 80, 120, 200, 400, 800, 2000, 5000]
const GEMS_LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2]]
const GEMS_MAX_X = 1000 // أقصى مكسب في اللفة = الرهان × ١٠٠٠
// 🐟 صيد النيل: كل سمكة ليها مضاعف، والفرصة إنك تصطادها ٠٫٩ ÷ المضاعف
const FISH = { s: 2, m: 5, l: 10, c: 30, g: 100 }
// 🎯 الروليت: ٠–٣٦
const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]
// 🍀 الهدية المحظوظة: بترجعلك نسبة من تمنها كوينز حظ
const LGIFT = [[0, 70], [0.5, 15], [1, 9], [2, 4], [5, 1.5], [10, 0.5]]
const LGIFT_DAY = 60

// كل لعبة بترجع { r: النتيجة، x: المضاعف } — المكسب = الرهان × x
function play(game, pick) {
  if (game === "chariot") {
    const p = parseInt(pick, 10)
    if (!(p >= 1 && p <= CHARIOTS)) throw new Error("اختار عربية")
    const order = [1, 2, 3, 4, 5]
    for (let i = order.length - 1; i > 0; i--) { const j = rnd(i + 1); const t = order[i]; order[i] = order[j]; order[j] = t }
    return { r: { order }, x: order[0] === p ? CHARIOT_X : 0 }
  }
  if (game === "number") {
    const d = [rnd(10), rnd(10), rnd(10)]
    let x = 0
    if (d[0] === d[1] && d[1] === d[2]) x = d[0] === 7 ? 100 : 50
    else if (d[0] === d[1] || d[1] === d[2] || d[0] === d[2]) x = 1.3
    return { r: { d }, x }
  }
  if (game === "horus") {
    if (["h", "a", "t"].indexOf(pick) < 0) throw new Error("اختار حورس ولا أنوبيس ولا تعادل")
    const h = rnd(13) + 1, a = rnd(13) + 1
    let x = 0
    if (h === a) x = pick === "t" ? 11 : pick === "h" || pick === "a" ? 0.5 : 0
    else if ((h > a && pick === "h") || (a > h && pick === "a")) x = 2
    return { r: { h, a }, x }
  }
  if (game === "lion") {
    const p = parseInt(pick, 10)
    if (!(p >= 0 && p < LION_X.length)) throw new Error("اختار أكلة")
    if (SR.random() < LION_ROAR) return { r: { slot: -1 }, x: 0 }
    const slot = weighted(LION_X.map((m) => 1 / m))
    return { r: { slot }, x: slot === p ? LION_X[p] : 0 }
  }
  if (game === "roulette") {
    const n = rnd(37)
    const s = String(pick)
    let x = 0
    if (s === "red") x = REDS.indexOf(n) >= 0 ? 2 : 0
    else if (s === "black") x = n > 0 && REDS.indexOf(n) < 0 ? 2 : 0
    else if (s === "odd") x = n > 0 && n % 2 === 1 ? 2 : 0
    else if (s === "even") x = n > 0 && n % 2 === 0 ? 2 : 0
    else if (/^n([0-9]|[12][0-9]|3[0-6])$/.test(s)) x = parseInt(s.slice(1), 10) === n ? 36 : 0
    else throw new Error("اختار رهانك")
    return { r: { n }, x }
  }
  if (game === "slots") {
    const s = [weighted(SLOT_W), weighted(SLOT_W), weighted(SLOT_W)]
    let x = 0
    if (s[0] === s[1] && s[1] === s[2]) x = SLOT_3[s[0]]
    else if (s[0] === s[1]) x = SLOT_2[s[0]]
    else if (s[1] === s[2]) x = SLOT_2[s[1]]
    return { r: { s }, x }
  }
  if (game === "gems") return gemsSpin()
  if (game === "fish") {
    const m = FISH[pick]
    if (!m) throw new Error("اختار سمكة")
    return { r: { caught: SR.random() < 0.9 / m }, x: 0, fx: m }
  }
  throw new Error("لعبة مش موجودة")
}

// g[بكرة][صف]، والمكسب لكل خط = (الرهان ÷ ٥) × مضاعف الخط
function gemsSpin() {
  const g = []
  for (let c = 0; c < 5; c++) g.push([weighted(GEMS_W), weighted(GEMS_W), weighted(GEMS_W)])
  const w = gemsLines(g)
  return { r: { g, lines: w.lines }, x: w.x }
}
function gemsLines(g) {
  const lines = []
  let x = 0
  GEMS_LINES.forEach((l, i) => {
    const s = g[0][l[0]]
    let k = 1
    while (k < 5 && g[k][l[k]] === s) k++
    if (k < 3) return
    const m = (k === 5 ? GEMS_5 : k === 4 ? GEMS_4 : GEMS_3)[s] / GEMS_LINES.length
    lines.push({ i, n: k, s, x: m })
    x += m
  })
  return { lines, x: Math.min(GEMS_MAX_X, Math.round(x * 100) / 100) }
}

// كوينز الحظ
function lucky(w) { return w.getInt("lucky") }
// بيخصم من كوينز الحظ الأول وبعدين من الكوينز العادية. بيرجّع قد إيه اتخصم من كل نوع
function spend(tx, uid, amount, kind, note) {
  const g = require(`${__hooks}/gamelib.js`)
  const w = g.wallet(tx, uid)
  // 💎 الترتيب (بأمر المالك: الصرف من المدفوع الأول): الكوينز المشحونة ← كوينز الحظ ← باقي الكوينز المجانية
  // علشان هدية العضو الشاحن تعمل ماس حتى لو معاه كوينز حظ (كانت كوينز الحظ بتتصرف الأول فالهدية تطلع ٠ ماس)
  const fromPaid = Math.min(Math.max(0, Math.min(w.getInt("paid"), w.getInt("coins"))), amount)
  const fromLucky = Math.min(lucky(w), amount - fromPaid)
  if (fromLucky > 0) { w.set("lucky", lucky(w) - fromLucky); tx.save(w) }
  const rest = amount - fromLucky
  if (rest > 0) g.addCoins(tx, uid, -rest, kind, note)
  return { lucky: fromLucky, coins: rest }
}
// 🎮 رهان الألعاب: من الكوينز العادية بس (كوينز الحظ بتتصرف في الهدايا بس) — قرار المالك
function spendGame(tx, uid, amount, kind, note) {
  require(`${__hooks}/gamelib.js`).addCoins(tx, uid, -amount, kind, note)
  return { lucky: 0, coins: amount }
}
function win(tx, uid, amount) {
  const g = require(`${__hooks}/gamelib.js`)
  const w = g.wallet(tx, uid)
  w.set("lucky", lucky(w) + amount)
  tx.save(w)
  return lucky(w)
}
function playsToday(app, uid) {
  const rows = arrayOf(new DynamicModel({ n: 0 }))
  const t = new Date(require(`${__hooks}/partylib.js`).dayStart()).toISOString().replace("T", " ")
  app.db().newQuery("SELECT COUNT(*) AS n FROM miniplays WHERE uid = {:u} AND created >= {:t} AND game IN ('" + GAMES.join("','") + "')").bind({ u: uid, t }).all(rows)
  return rows[0].n
}
function lgiftToday(app, uid) {
  const t = new Date(require(`${__hooks}/partylib.js`).dayStart()).toISOString().replace("T", " ")
  return app.countRecords("miniplays", $dbx.exp("uid = {:u} AND created >= {:t} AND game = 'lgift'", { u: uid, t }))
}
// 🍀 الهدية المحظوظة: مضاعف عشوائي من تمن الهدية بيرجع كوينز حظ
function lgiftRoll() {
  const i = weighted(LGIFT.map((x) => x[1]))
  return LGIFT[i][0]
}

module.exports = { GAMES, AR, GEMS_W, GEMS_3, GEMS_4, GEMS_5, GEMS_LINES, gemsLines, DAY_PLAYS, LION_X, SLOT_3, SLOT_2, FISH, REDS, CHARIOT_X, LGIFT, LGIFT_DAY, play, spend, spendGame, win, lucky, playsToday, lgiftToday, lgiftRoll, winGame }

// 🪙 مكسب الألعاب (ألعاب الحظ وفروت وجيمز والجاكبوت وهدية الحظ): كوينز عادية أو كوينز حظ حسب «المكسب بيرجع إيه» (winTo)
// الكوينز العادية اللي بتتكسب مابتتحسبش «مدفوعة»، فالهدية بيها مابتدّيش المضيف أرباح غير لو «الكوينز المجانية تعمل أرباح» شغالة
function winGame(tx, uid, amount, note) {
  if (!(amount > 0)) return
  let to = "coins"
  try { to = require(`${__hooks}/luckeconomylib.js`).read(tx).data.winTo } catch (_) {}
  if (to === "coins") { require(`${__hooks}/gamelib.js`).addCoins(tx, uid, amount, "luck-win", note || "مكسب ألعاب الحظ"); return }
  win(tx, uid, amount)
}
