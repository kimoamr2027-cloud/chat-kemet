// 🎲 ملك النرد — محرك الجولة للمعاينة المحلية (محاكاة على الجهاز، مش أونلاين)
// OPEN → LOCKED → ROLLING → RESULT → جولة جديدة. الوقت بيتحسب من ساعة بنمرّرها (علشان الاختبار).
// الرصيد ترفيهي مجاني منفصل تمامًا عن الكوينز الحقيقية والمحفظة والهدايا.
import { rollDice, settle, validKey } from './rules.js'

export const DEFAULT_CFG = {
  open: 35000, lock: 1000, roll: 3000, result: 5000,
  chips: [1000, 5000, 10000, 50000], start: 100000,
}
export const PHASES = ['OPEN', 'LOCKED', 'ROLLING', 'RESULT']

export function createEngine({ cfg = DEFAULT_CFG, now = () => Date.now(), rand, state } = {}) {
  const C = { ...DEFAULT_CFG, ...cfg }
  const cycle = C.open + C.lock + C.roll + C.result
  const s = state || { balance: C.start, round: 1, t0: now(), bets: {}, seen: [], history: [], day: { key: dayKey(now()), net: 0 }, settled: 0, dice: null, last: null }

  function phaseAt(t) {
    const x = t - s.t0
    if (x < C.open) return { phase: 'OPEN', left: C.open - x }
    if (x < C.open + C.lock) return { phase: 'LOCKED', left: C.open + C.lock - x }
    if (x < C.open + C.lock + C.roll) return { phase: 'ROLLING', left: C.open + C.lock + C.roll - x }
    if (x < cycle) return { phase: 'RESULT', left: cycle - x }
    return null
  }
  // بنقدّم الجولات لحد الوقت الحالي (لو الصفحة كانت مقفولة بنسوّي الجولة مرة واحدة بس)
  function tick() {
    const t = now()
    for (let guard = 0; guard < 10000; guard++) {
      const p = phaseAt(t)
      if (p && (p.phase === 'OPEN' || p.phase === 'LOCKED')) break
      if (!s.dice) s.dice = rollDice(rand) // النتيجة بتتحدد بعد الإغلاق بس
      if (p && p.phase === 'ROLLING') break
      if (s.settled !== s.round) finish() // التسوية مرة واحدة بس لكل جولة
      if (p) break
      // جولة جديدة
      s.round += 1; s.t0 += cycle; s.bets = {}; s.seen = []; s.dice = null
      // غياب طويل: الجولات اللي فاتت مفيهاش توقعات، فبننط عليها مرة واحدة
      const behind = Math.floor((t - s.t0) / cycle)
      if (behind > 1) { s.round += behind - 1; s.t0 += (behind - 1) * cycle }
    }
    const d = dayKey(t)
    if (s.day.key !== d) s.day = { key: d, net: 0 }
    return view()
  }
  function finish() {
    const r = settle(s.bets, s.dice)
    s.balance += r.returned // الخصم حصل وقت التسجيل
    s.day.net += r.net
    s.last = { round: s.round, dice: s.dice, ...r }
    s.history = [{ round: s.round, dice: s.dice }, ...s.history].slice(0, 10)
    s.settled = s.round
  }
  // تسجيل توقع: مرة واحدة لكل مفتاح طلب (idempotency) — الضغط المتكرر مابيخصمش تاني
  function place(key, amount, reqId) {
    const p = phaseAt(now())
    if (!p || p.phase !== 'OPEN') return { ok: false, why: 'closed' }
    if (!validKey(key)) return { ok: false, why: 'bad-key' }
    if (!C.chips.includes(amount)) return { ok: false, why: 'bad-amount' }
    if (reqId && s.seen.includes(reqId)) return { ok: true, dup: true }
    if (s.balance < amount) return { ok: false, why: 'balance' }
    s.balance -= amount
    s.bets[key] = (s.bets[key] || 0) + amount
    if (reqId) s.seen.push(reqId)
    return { ok: true }
  }
  // إلغاء كل التوقعات (قبل الإغلاق بس) — بيرجّع القيمة كاملة
  function cancel() {
    const p = phaseAt(now())
    if (!p || p.phase !== 'OPEN') return { ok: false, why: 'closed' }
    const back = Object.values(s.bets).reduce((a, b) => a + b, 0)
    s.balance += back; s.bets = {}
    return { ok: true, back }
  }
  function reset() { s.balance = C.start; s.day = { key: dayKey(now()), net: 0 } }
  function view() {
    const p = phaseAt(now()) || { phase: 'RESULT', left: 0 }
    const staked = Object.values(s.bets).reduce((a, b) => a + b, 0)
    return { ...p, round: s.round, balance: s.balance, bets: { ...s.bets }, staked, history: s.history, dayNet: s.day.net, dice: p.phase === 'ROLLING' || p.phase === 'RESULT' ? s.dice : null, last: s.last }
  }
  return { tick, place, cancel, reset, view, state: s, cfg: C }
}

const dayKey = (t) => new Date(t).toISOString().slice(0, 10)
