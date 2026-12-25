// اختبارات منطق فروت 77: node prototypes/fruit-77/test-engine.cjs
const E = require('./engine.js')
let pass = 0, fail = 0
const t = (name, fn) => { try { fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '—', e.message) } }
const eq = (a, b, m) => { if (a !== b) throw new Error((m || '') + ` expected ${b} got ${a}`) }
const throws = (fn, m) => { try { fn() } catch (_) { return } throw new Error('expected throw: ' + (m || '')) }

t('9 sectors: 4 plum, 4 melon, one 77', () => {
  eq(E.SECTORS.length, 9)
  eq(E.SECTORS.filter((s) => s === 'plum').length, 4); eq(E.SECTORS.filter((s) => s === 'melon').length, 4); eq(E.SECTORS.filter((s) => s === 'seven').length, 1)
})
t('multipliers and published odds 4/9, 4/9, 1/9', () => {
  eq(E.MULT.plum, 2); eq(E.MULT.melon, 2); eq(E.MULT.seven, 8)
  const p = E.probabilities(); eq(p.plum, 4 / 9); eq(p.melon, 4 / 9); eq(p.seven, 1 / 9)
})
t('drawSector covers every sector equally', () => {
  const hits = Array(9).fill(0)
  for (let i = 0; i < 9000; i++) hits[E.drawSector((i + 0.5) / 9000)]++
  hits.forEach((h, i) => eq(h, 1000, 'sector ' + i))
})
t('pointer lands on the drawn sector for all 9 results (any number of turns)', () => {
  for (let i = 0; i < 9; i++) for (const turns of [0, 1, 5, 7]) eq(E.sectorAt(E.angleFor(i, turns)), i, `sector ${i} turns ${turns}`)
})
t('payout = stake × multiplier for the matching symbol only, for all 9 results', () => {
  const alloc = { plum: 100, melon: 500, seven: 1000 }
  E.SECTORS.forEach((s, i) => { const r = E.payout(alloc, s); eq(r.total, alloc[s] * E.MULT[s], 'sector ' + i); eq(r.staked, 1600) })
})
t('one debit per bet and stacking on the same symbol', () => {
  const w = E.wallet(10000), r = E.round(1)
  E.bet(w, r, 'seven', 100); E.bet(w, r, 'seven', 500); E.bet(w, r, 'plum', 1000)
  eq(w.balance, 8400); eq(r.alloc.seven, 600)
})
t('illegal amount, unknown symbol and low balance refused, balance never negative', () => {
  const w = E.wallet(300), r = E.round(1)
  throws(() => E.bet(w, r, 'plum', 200)); throws(() => E.bet(w, r, 'kiwi', 100)); throws(() => E.bet(w, r, 'plum', 500)); throws(() => E.bet(w, r, 'plum', 100.5))
  E.bet(w, r, 'plum', 100); E.bet(w, r, 'plum', 100); E.bet(w, r, 'plum', 100); throws(() => E.bet(w, r, 'plum', 100))
  eq(w.balance, 0)
})
t('timer end closes bets', () => { const w = E.wallet(), r = E.round(1); E.lock(r, 0.5); throws(() => E.bet(w, r, 'plum', 100)); eq(w.balance, E.START) })
t('cancel returns every stake once, only before lock', () => {
  const w = E.wallet(), r = E.round(1)
  E.bet(w, r, 'plum', 1000); E.bet(w, r, 'seven', 500); eq(E.cancel(w, r), 1500); eq(w.balance, E.START); throws(() => E.cancel(w, r))
  E.bet(w, r, 'plum', 100); E.lock(r, 0.1); throws(() => E.cancel(w, r))
})
t('repeat copies previous picks only into an empty open round with enough balance', () => {
  const prev = { plum: 1000, seven: 500 }
  const w = E.wallet(), r = E.round(2); eq(E.repeat(w, r, prev), 1500); eq(w.balance, 8500); eq(r.alloc.seven, 500)
  throws(() => E.repeat(w, r, prev), 'not empty')
  const w2 = E.wallet(1000); throws(() => E.repeat(w2, E.round(3), prev), 'balance'); eq(w2.balance, 1000)
  const r3 = E.round(4); E.lock(r3, 0.2); throws(() => E.repeat(E.wallet(), r3, prev), 'locked')
})
t('settle once; non-participation keeps balance; losing stake consumed', () => {
  const w = E.wallet(), r = E.round(1); E.bet(w, r, 'seven', 1000); r.phase = 'locked'; r.sector = 0
  eq(E.settle(w, r).total, 8000); eq(E.settle(w, r).dup, true); eq(w.balance, 10000 - 1000 + 8000)
  const w2 = E.wallet(), r2 = E.round(2); E.lock(r2, 0.4); E.settle(w2, r2); eq(w2.balance, E.START)
  const w3 = E.wallet(), r3 = E.round(3); E.bet(w3, r3, 'plum', 500); r3.phase = 'locked'; r3.sector = 2; E.settle(w3, r3); eq(w3.balance, 9500)
})
t('refill only under 100 in an open round with no picks', () => {
  const w = E.wallet(50), r = E.round(1); eq(E.refill(w, r), E.START)
  throws(() => E.refill(E.wallet(100), E.round(2)))
  const r3 = E.round(3); E.lock(r3, 0.1); throws(() => E.refill(E.wallet(10), r3))
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
