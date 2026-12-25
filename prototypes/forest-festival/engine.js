// 🌳 مهرجان الغابة — منطق اللعبة الصافي (من غير واجهة ولا شبكة). نفس القواعد اللي على السيرفر في server/pb_hooks/forestlib.js
// نقاط ترفيه مجانية بس: مش بتتشحن ولا بتتباع ولا بتتحول ولا بتتسحب، ومالهاش أي علاقة بالكوينز أو الهدايا
;(function (root, factory) {
  const E = factory()
  if (typeof module === 'object' && module.exports) module.exports = E
  else root.FFEngine = E
})(typeof self !== 'undefined' ? self : this, function () {
  const ANIMALS = ['fox', 'wolf', 'tiger', 'lion', 'squirrel', 'deer', 'sheep', 'rabbit']
  const MULT = { fox: 10, wolf: 15, tiger: 25, lion: 45, squirrel: 5, deer: 5, sheep: 5, rabbit: 5 }
  const GROUPS = { wild: ['fox', 'wolf', 'tiger', 'lion'], leaf: ['squirrel', 'deer', 'sheep', 'rabbit'] }
  const OUTCOMES = ANIMALS.concat(['wild', 'leaf'])
  // أوزان تجريبية معلنة للعضو (مش احتمالات أي لعبة تانية). المجموع ١٠٠
  const WEIGHTS = { fox: 8, wolf: 5, tiger: 3, lion: 1, squirrel: 19, deer: 19, sheep: 19, rabbit: 19, wild: 2, leaf: 5 }
  const CHIPS = [1000, 5000, 10000, 50000]
  const START = 100000, REFILL_BELOW = 1000
  const TIMES = { sel: 15, reveal: 4, show: 6 }
  const NAMES = { fox: 'الثعلب', wolf: 'الذئب', tiger: 'النمر', lion: 'الأسد', squirrel: 'السنجاب', deer: 'الأيل', sheep: 'الخروف', rabbit: 'الأرنب', wild: 'البرية', leaf: 'الأعشاب' }

  const sum = (o) => Object.keys(o || {}).reduce((a, k) => a + (o[k] | 0), 0)
  const isInt = (n) => typeof n === 'number' && Number.isSafeInteger(n)

  // الحيوانات اللي بتكسب في نتيجة معينة
  function matched(outcome) {
    if (GROUPS[outcome]) return GROUPS[outcome].slice()
    return ANIMALS.indexOf(outcome) >= 0 ? [outcome] : []
  }
  // u: رقم من ٠ لأقل من ١ (على السيرفر من crypto، وفي المعاينة من crypto.getRandomValues)
  function drawFrom(u, weights) {
    const w = weights || WEIGHTS
    const total = OUTCOMES.reduce((a, o) => a + w[o], 0)
    let x = u * total
    for (const o of OUTCOMES) { if (x < w[o]) return o; x -= w[o] }
    return OUTCOMES[OUTCOMES.length - 1]
  }
  function probabilities(weights) {
    const w = weights || WEIGHTS, total = OUTCOMES.reduce((a, o) => a + w[o], 0), out = {}
    OUTCOMES.forEach((o) => { out[o] = w[o] / total })
    return out
  }
  // العائد المتوقع لكل نقطة على حيوان (بيتعرض للعضو علشان الشفافية)
  function expected(weights) {
    const p = probabilities(weights), out = {}
    ANIMALS.forEach((a) => {
      const g = GROUPS.wild.indexOf(a) >= 0 ? 'wild' : 'leaf'
      out[a] = (p[a] + p[g]) * MULT[a]
    })
    return out
  }
  // المكافأة = المخصص × المضاعف (شاملة القيمة الأصلية). في نتيجة المجموعة كل حيوان مطابق بيتحسب لوحده
  function payout(alloc, outcome) {
    const wins = {}
    let total = 0
    matched(outcome).forEach((a) => {
      const v = (alloc && alloc[a]) | 0
      if (v > 0) { wins[a] = v * MULT[a]; total += wins[a] }
    })
    return { total, wins, staked: sum(alloc) }
  }
  function betError(balance, phase, animal, chip) {
    if (phase !== 'open') return 'الاختيار قفل، استنى الجولة الجاية'
    if (ANIMALS.indexOf(animal) < 0) return 'اختار حيوان'
    if (!isInt(chip) || CHIPS.indexOf(chip) < 0) return 'القيمة دي مش متاحة'
    if (!isInt(balance) || balance < chip) return 'رصيدك مش كفاية'
    return null
  }

  // ===== محفظة وجولة محلية (للمعاينة والاختبارات) =====
  function wallet(balance) { return { balance: isInt(balance) ? balance : START } }
  function round(k) { return { k: k | 0, phase: 'open', alloc: {}, outcome: null, settled: false, result: null } }
  function bet(w, r, animal, chip) {
    const e = betError(w.balance, r.phase, animal, chip)
    if (e) throw new Error(e)
    w.balance -= chip
    r.alloc[animal] = (r.alloc[animal] | 0) + chip
    return w.balance
  }
  function cancel(w, r) {
    if (r.phase !== 'open') throw new Error('الجولة اتقفلت، مينفعش تلغي')
    const back = sum(r.alloc)
    w.balance += back
    r.alloc = {}
    return back
  }
  function lock(r, u) {
    if (r.phase !== 'open') return r.outcome
    r.phase = 'locked'
    r.outcome = drawFrom(u)
    return r.outcome
  }
  function settle(w, r) {
    if (r.settled) return { dup: true, total: 0 }
    if (!r.outcome) throw new Error('لسه مفيش نتيجة')
    const res = payout(r.alloc, r.outcome)
    w.balance += res.total
    r.settled = true
    r.phase = 'settled'
    r.result = res
    return res
  }
  function refillError(w, r) {
    if (w.balance >= REFILL_BELOW) return 'التجديد متاح لما رصيدك يقل عن ' + REFILL_BELOW
    if (r && sum(r.alloc) > 0) return 'ألغِ اختيارك في الجولة المفتوحة الأول'
    return null
  }
  function refill(w, r) {
    const e = refillError(w, r)
    if (e) throw new Error(e)
    w.balance = START
    return w.balance
  }

  return { ANIMALS, MULT, GROUPS, OUTCOMES, WEIGHTS, CHIPS, START, REFILL_BELOW, TIMES, NAMES, sum, matched, drawFrom, probabilities, expected, payout, betError, wallet, round, bet, cancel, lock, settle, refillError, refill }
})
