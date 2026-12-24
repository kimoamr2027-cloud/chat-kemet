// اختبارات ملك النرد: node tests/diceRoyale.test.mjs
import { multFor, settle, winningKeys, SUM_MULT, rollDice, fairDie, ALL_KEYS, isTriple } from '../src/gamecenter/games/diceRoyale/rules.js'
import { createEngine } from '../src/gamecenter/games/diceRoyale/engine.js'
let fails = 0, passes = 0
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m) } }

// ١) كل النتايج الـ ٢١٦
let n = 0
for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) {
  const d = [a, b, c], s = a + b + c, tri = isTriple(d); n++
  ok(multFor('small', d) === (!tri && s <= 10 ? 2 : 0), `small ${d}`)
  ok(multFor('big', d) === (!tri && s >= 11 ? 2 : 0), `big ${d}`)
  for (let k = 4; k <= 17; k++) ok(multFor(`s${k}`, d) === (!tri && k === s ? SUM_MULT[k] : 0), `sum${k} ${d}`)
  for (let t = 1; t <= 6; t++) ok(multFor(`t${t}`, d) === (tri && a === t ? 210 : 0), `t${t} ${d}`)
  // مفيش مجموع ٣ أو ١٨ من غير ثلاثي
  if (!tri) ok(s >= 4 && s <= 17, `range ${d}`)
}
ok(n === 216, 'all 216')
// ٢) المضاعفات
const M = { 4: 70, 17: 70, 5: 35, 16: 35, 6: 23, 15: 23, 7: 13, 14: 13, 8: 9, 13: 9, 9: 8, 12: 8, 10: 7, 11: 7 }
for (const [k, v] of Object.entries(M)) ok(SUM_MULT[k] === v, `mult ${k}`)
// ٣) حالة 2,2,2: الصغير والمجموع ٦ بيخسروا، وثلاثي ٢٢٢ بس بيكسب
let r = settle({ small: 1000, s6: 1000, t2: 1000, t3: 1000 }, [2, 2, 2])
ok(r.staked === 4000 && r.returned === 210000 && r.net === 206000 && Object.keys(r.wins).join() === 't2', '2,2,2 ' + JSON.stringify(r))
ok(winningKeys([2, 2, 2]).join() === 't2', 'winning keys 222')
r = settle({ big: 5000, s11: 1000 }, [5, 5, 1])
ok(r.returned === 5000 * 2 + 1000 * 7 && r.net === 11000, 'big+11')
// ٤) العدالة: توزيع متساوي تقريبًا ومن غير تحيّز
const cnt = [0, 0, 0, 0, 0, 0, 0]
for (let i = 0; i < 60000; i++) cnt[fairDie()]++
ok(cnt.slice(1).every((x) => Math.abs(x - 10000) < 500), 'fair ' + cnt.slice(1))
let seq = [255, 252, 5]; ok(fairDie(() => seq.shift()) === 6, 'reject >=252')

// ٥) المحرك: إغلاق، رصيد، تكرار، إلغاء، تسوية مرة واحدة، استعادة
let t = 0
const fixed = [1, 1, 3] // نرد ثابت للاختبار: 1,1,3 = 5 صغير
let q = []; const rand = () => { if (!q.length) q = fixed.map((x) => x - 1); return q.shift() }
const e = createEngine({ now: () => t, rand, cfg: { start: 20000 } })
ok(e.tick().phase === 'OPEN', 'open')
ok(e.place('small', 5000, 'a').ok, 'bet ok')
ok(e.place('small', 5000, 'a').dup && e.view().balance === 15000, 'idempotent')
ok(e.place('s5', 1000, 'b').ok && e.view().staked === 6000, 'multi bets')
ok(!e.place('small', 777, 'c').ok, 'bad amount')
ok(e.place('big', 50000, 'd').why === 'balance', 'insufficient')
ok(e.cancel().back === 6000 && e.view().balance === 20000, 'cancel')
e.place('small', 5000, 'e'); e.place('s5', 1000, 'f')
t = 35500; ok(e.tick().phase === 'LOCKED' && e.place('big', 1000, 'g').why === 'closed' && !e.cancel().ok, 'locked')
t = 37000; let v = e.tick(); ok(v.phase === 'ROLLING' && v.dice && v.balance === 14000, 'rolling no settle yet')
t = 40500; v = e.tick(); ok(v.phase === 'RESULT' && v.balance === 14000 + 10000 + 35000, 'settled ' + v.balance)
const bal = v.balance; e.tick(); e.tick(); ok(e.view().balance === bal, 'settle once')
ok(v.last.net === 39000 && v.history.length === 1, 'net/history')
// استعادة بعد غياب طويل: الجولات بتعدّي من غير تسوية مكررة
e.place // (مقفولة)
t = 44000 + 44000 * 5 + 100; v = e.tick(); ok(v.phase === 'OPEN' && v.round === 7 && v.balance === bal && v.history.length >= 2, 'resume ' + JSON.stringify([v.round, v.balance, v.history.length]))
// state بيتحفظ ويرجع
const e2 = createEngine({ now: () => t, rand, state: JSON.parse(JSON.stringify(e.state)) })
ok(e2.tick().balance === bal && e2.view().round === 7, 'restore from storage')
t = 44000 * 100000; v = e.tick(); ok(v.phase === 'OPEN' && v.balance === bal && v.round === 100001, 'long absence ' + v.round)
console.log(`${passes} PASS, ${fails} FAIL`)
process.exit(fails ? 1 : 0)
