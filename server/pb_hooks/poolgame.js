// 🎱 قواعد البلياردو (٨ كور) على السيرفر
// - أول ضربة: البيضا قبل خط الضربة. - أول كورة تدخل بعد الكسر بتحدد مجموعتك (سادة ١–٧ أو مقلّمة ٩–١٥)
// - تكمّل لو دخّلت من مجموعتك من غير فاول. - فاول: البيضا دخلت، أو مالمستش حاجة، أو أول لمسة مش من مجموعتك
//   → الخصم بياخد البيضا في إيده (يحطها في أي حتة)
// - الـ٨: لو دخلت بعد ما تخلّص مجموعتك من غير فاول = كسبت، ولو قبلها أو مع فاول = خسرت
const lib = require(`${__hooks}/lib.js`)
const P = require(`${__hooks}/poollib.js`)

function init(t, rand) {
  t.balls = P.rack(P.rackOrder(rand))
  t.broken = false; t.groups = null; t.hand = 0; t.shotN = 0
}
const cleared = (balls, g) => balls.filter((b) => P.groupOf(b.n) === g).every((b) => b.in)

// بترجع { win: seat } لو اللعبة خلصت
function shot(t, s, b) {
  const num = (v) => { const n = Number(v); if (!isFinite(n)) lib.fail("ضربة غلط"); return n }
  const cue = t.balls.find((x) => x.n === 0)
  let x = cue.x, y = cue.y
  if (t.hand === s) {
    // البيضا في إيدك: تحطها مكان ما انت عايز (قبل الخط في أول ضربة)
    x = num(b.cx); y = num(b.cy)
    if (!t.broken && x > P.HEAD_X) lib.fail("في أول ضربة البيضا قبل الخط")
    if (!P.spotFree(t.balls, x, y)) lib.fail("حط البيضا في مكان فاضي")
  }
  const dx = num(b.dx), dy = num(b.dy), p = num(b.p)
  if (Math.abs(dx) + Math.abs(dy) < 1e-6 || !(p > 0 && p <= 1)) lib.fail("ضربة غلط")
  const before = t.balls
  const res = P.simulate(before, { x, y, dx, dy, p })
  const opp = 1 - s
  const mine = t.groups ? t.groups[s] : ""
  const wasCleared = mine ? cleared(before, mine) : false
  const potted = res.potted.filter((n) => n !== 0)
  let foul = res.cueIn || res.first < 0
  if (!foul && t.broken) {
    const fg = P.groupOf(res.first)
    if (mine) foul = !(fg === mine || (fg === "e" && wasCleared))
    else foul = fg === "e"
  }
  t.shotN = (t.shotN || 0) + 1
  t.last = { seat: s, x, y, dx, dy, p, before, potted, foul, first: res.first, cueIn: res.cueIn, n: t.shotN, at: Date.now() }
  const balls = res.balls
  // الـ٨ دخلت
  if (potted.indexOf(8) >= 0) {
    t.balls = balls; t.broken = true
    t.last.note = !foul && wasCleared ? "8-win" : "8-lose"
    return { win: !foul && wasCleared ? s : opp }
  }
  // البيضا دخلت: ترجع على السبوت (والخصم يقدر يحركها)
  if (res.cueIn) { const c = balls.find((q) => q.n === 0); c.in = false; c.x = 50; c.y = 50; if (!P.spotFree(balls, 50, 50)) { c.x = 30; c.y = 50 } }
  // تحديد المجموعات: أول كورة دخلت بعد الكسر من غير فاول
  if (!t.groups && t.broken && !foul && potted.length) {
    const g = P.groupOf(potted[0])
    t.groups = s === 0 ? [g, g === "s" ? "t" : "s"] : [g === "s" ? "t" : "s", g]
    t.last.note = "groups"
  }
  const myG = t.groups ? t.groups[s] : ""
  const keep = !foul && potted.length > 0 && (!myG || potted.some((n) => P.groupOf(n) === myG) || !t.broken)
  t.broken = true
  t.balls = balls
  t.hand = foul ? opp : -1
  if (foul) t.last.note = res.cueIn ? "scratch" : res.first < 0 ? "miss" : "wrong"
  return { next: keep ? s : opp }
}
module.exports = { init, shot }
