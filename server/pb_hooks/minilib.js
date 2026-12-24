// 🎮 ألعاب الغرفة: الزهر، وعجلة الحظ الفرعونية، وحجر ورقة مقص
// حدود علشان محدش يخسر كتير: أقصى رهان، وأقصى خسارة في اليوم، وأقصى عدد لعبات في اليوم
const SR = require(`${__hooks}/securerand.js`) // عشوائية آمنة (crypto) بدل Math.random
const BETS = [10, 50, 100, 200, 500]
const MAX_BET = 500
const DAY_LOSS = 100000
const DAY_PLAYS = 60
const WHEEL_COST = 50
// العجلة: [الجايزة × تمن اللفّة، الوزن] — المتوسط حوالي ٩٠٪ من التمن
const WHEEL = [
  { x: 0, w: 30, label: "حظ أوفر" },
  { x: 0.5, w: 22, label: "نص" },
  { x: 1, w: 20, label: "رجّعت" },
  { x: 1.5, w: 14, label: "×1.5" },
  { x: 2, w: 9, label: "×2" },
  { x: 3, w: 4, label: "×3" },
  { x: 10, w: 1, label: "كنز الفرعون ×10" },
]

function dayStart() { return require(`${__hooks}/partylib.js`).dayStart() }
// صافي اللعب النهارده (خسارة = سالب) من كل الألعاب، وعدد لعبات الألعاب القديمة بس
// (ألعاب الحظ ليها عدّاد لوحدها في lucklib، فماينفعش تقفل الزهر والعجلة)
function today(app, uid) {
  const rows = arrayOf(new DynamicModel({ net: 0, n: 0 }))
  const t = new Date(dayStart()).toISOString().replace("T", " ")
  app.db().newQuery("SELECT COALESCE(SUM(win - bet), 0) AS net, COALESCE(SUM(CASE WHEN game IN ('dice', 'wheel', 'mora') THEN 1 ELSE 0 END), 0) AS n FROM miniplays WHERE uid = {:u} AND created >= {:t} AND game != 'lgift'").bind({ u: uid, t }).all(rows)
  return { net: rows[0].net, n: rows[0].n }
}
function check(app, uid, bet) {
  const lib = require(`${__hooks}/lib.js`)
  if (!(bet > 0 && bet <= MAX_BET)) lib.fail("الرهان من 10 لـ 500 كوين")
  const d = today(app, uid)
  if (d.n >= DAY_PLAYS) lib.fail("لعبت كتير النهارده 😅 تعالى بكرة")
  if (-d.net + bet > DAY_LOSS) lib.fail("وصلت لأقصى خسارة النهارده (100,000 كوين) — ارتاح وتعالى بكرة 🌙")
}
function log(tx, uid, name, room, game, bet, win, detail) {
  const r = new Record(tx.findCollectionByNameOrId("miniplays"))
  r.set("uid", uid); r.set("name", name); r.set("room", room || ""); r.set("game", game)
  r.set("bet", bet); r.set("win", win); r.set("detail", detail || {})
  tx.save(r)
  return r
}
const rnd = (n) => Math.floor(SR.random() * n)

const MORA_WINDOW_MS = 30 * 60 * 1000

module.exports = { MORA_WINDOW_MS, BETS, MAX_BET, DAY_LOSS, DAY_PLAYS, WHEEL, WHEEL_COST, today, check, log, rnd }
