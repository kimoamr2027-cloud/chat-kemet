// 🃏 ورق كيمت على السيرفر: التوزيع والسحب واللعب وترتيب الدور (الورق مخفي: كل لاعب بيشوف ورقه بس)
const lib = require(`${__hooks}/lib.js`)
const g = require(`${__hooks}/gamelib.js`)
const C = require(`${__hooks}/cardslib.js`)

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = g.rand(i + 1); const x = a[i]; a[i] = a[j]; a[j] = x } return a }
// اللي عليه الدور بعد كده (في الاتجاه الحالي، ومن غير اللي خرجوا)
function step(t, from) {
  const n = t.seats.length
  for (let k = 1; k <= n; k++) { const j = (((from + k * t.dir) % n) + n) % n; if (!t.left[t.seats[j]]) return j }
  return from
}
function handRec(tx, t, uid) {
  try { return tx.findRecordById("hands", t.id + "_" + uid) } catch (_) {
    const h = new Record(tx.findCollectionByNameOrId("hands")); h.set("id", t.id + "_" + uid); h.set("owner", uid); h.set("table", t.id); h.set("open", false); return h
  }
}
// التوزيع: ٧ لكل واحد، وأول ورقة على الأرض رقم (مش حركة)
function deal(tx, rec, t) {
  const deck = shuffle(Array.from({ length: C.CARD_COUNT }, (_, i) => i))
  t.seats.forEach((u, k) => {
    const h = handRec(tx, t, u)
    const cards = deck.splice(0, 7)
    h.set("tiles", cards); h.set("sum", cards.length); h.set("open", false); tx.save(h)
    t["c" + k] = 7
  })
  let i = deck.findIndex((x) => C.cardOf(x).v <= 9)
  const top = deck.splice(i, 1)[0]
  rec.set("deck", deck)
  t.top = top; t.color = C.cardOf(top).c; t.pile = [top]; t.dir = 1; t.drew = -1
  t.size = t.seats.length; t.status = "playing"; t.turn = 0; t.turnAt = Date.now(); t.moves = 0
}
// سحب n ورقة لكرسي (ولو الورق خلص بنخلط اللي على الأرض من غير آخر ورقة)
function draw(tx, rec, t, seat, n) {
  let deck = lib.readJSON(rec, "deck") || []
  const h = handRec(tx, t, t.seats[seat])
  const cards = lib.readJSON(h, "tiles") || []
  const got = []
  for (let k = 0; k < n; k++) {
    if (!deck.length) {
      const pile = (t.pile || []).slice(0, -1)
      if (!pile.length) break
      deck = shuffle(pile); t.pile = [t.top]
    }
    got.push(deck.shift())
  }
  h.set("tiles", cards.concat(got)); h.set("sum", cards.length + got.length); tx.save(h)
  rec.set("deck", deck)
  t["c" + seat] = cards.length + got.length
  return got
}
function play(tx, rec, t, seat, x, color) {
  const h = handRec(tx, t, t.seats[seat])
  const cards = lib.readJSON(h, "tiles") || []
  if (cards.indexOf(x) < 0) lib.fail("الورقة دي مش معاك")
  if (!C.canPlay(x, t.top, t.color)) lib.fail("الورقة دي ماتنفعش")
  if (t.drew === seat && t.drewCard !== x) lib.fail("بعد السحب تقدر تلعب الورقة اللي سحبتها بس")
  const { v } = C.cardOf(x)
  let col = C.cardOf(x).c
  if (C.isWild(x)) { col = parseInt(color, 10); if (!(col >= 0 && col <= 3)) lib.fail("اختار لون") }
  const left = cards.filter((y) => y !== x)
  h.set("tiles", left); h.set("sum", left.length); tx.save(h)
  t["c" + seat] = left.length
  t.top = x; t.color = col; t.pile = (t.pile || []).concat([x]).slice(-110)
  t.drew = -1; t.moves = (t.moves || 0) + 1
  t.last = { seat, kind: "play", x, color: col, at: Date.now() }
  if (!left.length) return "win"
  const active = t.seats.filter((u) => !t.left[u]).length
  const nxt = step(t, seat)
  if (v === C.SKIP) t.turn = step(t, nxt)
  else if (v === C.REV) { if (active <= 2) t.turn = seat; else { t.dir = -t.dir; t.turn = step(t, seat) } }
  else if (v === C.DRAW2 || v === C.WILD4) { draw(tx, rec, t, nxt, v === C.DRAW2 ? 2 : 4); t.last.hit = nxt; t.turn = step(t, nxt) }
  else t.turn = nxt
  t.turnAt = Date.now()
  return ""
}
module.exports = { deal, draw, play, step }
