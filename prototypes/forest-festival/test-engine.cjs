// اختبارات منطق مهرجان الغابة: node prototypes/forest-festival/test-engine.cjs
const E = require('./engine.js')
let pass = 0, fail = 0
const t = (name, fn) => { try { fn(); pass++; console.log('✓', name) } catch (e) { fail++; console.log('✗', name, '—', e.message) } }
const eq = (a, b, m) => { if (a !== b) throw new Error((m || '') + ` expected ${b} got ${a}`) }
const throws = (fn, m) => { try { fn() } catch (_) { return } throw new Error('expected throw: ' + (m || '')) }

t('weights sum to 100 and cover all 10 outcomes', () => {
  eq(E.OUTCOMES.length, 10)
  eq(E.OUTCOMES.reduce((a, o) => a + E.WEIGHTS[o], 0), 100)
})
t('multipliers', () => {
  const want = { fox: 10, wolf: 15, tiger: 25, lion: 45, squirrel: 5, deer: 5, sheep: 5, rabbit: 5 }
  for (const a in want) eq(E.MULT[a], want[a], a)
})
t('drawFrom maps the whole [0,1) range by weight', () => {
  const hits = {}; E.OUTCOMES.forEach((o) => { hits[o] = 0 })
  for (let i = 0; i < 10000; i++) hits[E.drawFrom((i + 0.5) / 10000)]++
  E.OUTCOMES.forEach((o) => eq(hits[o], E.WEIGHTS[o] * 100, o))
  eq(E.drawFrom(0), 'fox'); eq(E.drawFrom(0.999999), 'leaf')
})
t('every single-animal result pays alloc × multiplier, others lose', () => {
  E.ANIMALS.forEach((a) => {
    const alloc = {}; E.ANIMALS.forEach((x) => { alloc[x] = 1000 })
    const r = E.payout(alloc, a)
    eq(r.total, 1000 * E.MULT[a], a); eq(Object.keys(r.wins).length, 1); eq(r.staked, 8000)
  })
})
t('wild group pays each wild animal independently', () => {
  const r = E.payout({ fox: 1000, wolf: 5000, lion: 10000, deer: 50000 }, 'wild')
  eq(r.total, 1000 * 10 + 5000 * 15 + 10000 * 45); eq(r.wins.deer, undefined)
})
t('leaf group pays each leaf animal independently', () => {
  const r = E.payout({ squirrel: 1000, rabbit: 5000, tiger: 50000 }, 'leaf')
  eq(r.total, 1000 * 5 + 5000 * 5); eq(r.wins.tiger, undefined)
})
t('one debit per bet, stacking on the same animal', () => {
  const w = E.wallet(100000), r = E.round(1)
  E.bet(w, r, 'lion', 1000); E.bet(w, r, 'lion', 5000); E.bet(w, r, 'fox', 10000)
  eq(w.balance, 84000); eq(r.alloc.lion, 6000); eq(r.alloc.fox, 10000)
})
t('wrong chip, unknown animal and insufficient balance are refused without debit', () => {
  const w = E.wallet(3000), r = E.round(1)
  throws(() => E.bet(w, r, 'lion', 2000), 'chip'); throws(() => E.bet(w, r, 'dragon', 1000), 'animal')
  throws(() => E.bet(w, r, 'lion', 5000), 'balance'); throws(() => E.bet(w, r, 'lion', 1000.5), 'float')
  eq(w.balance, 3000)
})
t('no bets after the timer locks', () => {
  const w = E.wallet(), r = E.round(1); E.lock(r, 0.5)
  throws(() => E.bet(w, r, 'fox', 1000)); eq(w.balance, E.START)
})
t('cancel refunds before lock and is refused after', () => {
  const w = E.wallet(), r = E.round(1)
  E.bet(w, r, 'fox', 50000); eq(E.cancel(w, r), 50000); eq(w.balance, E.START)
  E.bet(w, r, 'fox', 1000); E.lock(r, 0.1); throws(() => E.cancel(w, r))
})
t('settlement happens once', () => {
  const w = E.wallet(), r = E.round(1)
  E.bet(w, r, 'lion', 1000); r.phase = 'locked'; r.outcome = 'lion'
  eq(E.settle(w, r).total, 45000); eq(E.settle(w, r).dup, true); eq(w.balance, 100000 - 1000 + 45000)
})
t('no participation keeps the balance', () => {
  const w = E.wallet(), r = E.round(1); E.lock(r, 0.3); E.settle(w, r); eq(w.balance, E.START)
})
t('losing bet is consumed', () => {
  const w = E.wallet(), r = E.round(1); E.bet(w, r, 'tiger', 10000); r.phase = 'locked'; r.outcome = 'deer'; E.settle(w, r); eq(w.balance, 90000)
})
t('refill only below 1000 and with no open allocation', () => {
  const w = E.wallet(500), r = E.round(1)
  eq(E.refill(w, r), E.START)
  const w2 = E.wallet(5000); throws(() => E.refill(w2, E.round(2)))
  const w3 = E.wallet(1500), r3 = E.round(3); E.bet(w3, r3, 'fox', 1000); throws(() => E.refill(w3, r3))
})
t('published probabilities and expected returns', () => {
  const p = E.probabilities(); eq(p.lion, 0.01); eq(p.leaf, 0.05)
  const x = E.expected(); eq(Math.round(x.lion * 100), 135); eq(Math.round(x.fox * 100), 100)
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
