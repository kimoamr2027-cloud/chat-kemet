// 🍉 فروت 77 — منطق العجلة الصافي (من غير واجهة ولا شبكة). نفس القواعد اللي على السيرفر في server/pb_hooks/fruit77lib.js
// كوينز ترفيه مجانية محصورة في اللعبة دي بس: مش بتتشحن ولا بتتباع ولا بتتحول ولا بتتسحب، ومالهاش علاقة بمحفظة الشات
;(function (root, factory) {
  const E = factory()
  if (typeof module === 'object' && module.exports) module.exports = E
  else root.F77Engine = E
})(typeof self !== 'undefined' ? self : this, function () {
  const SYMBOLS = ['plum', 'melon', 'seven']
  const MULT = { plum: 2, melon: 2, seven: 8 }
  // ٩ قطاعات مع عقارب الساعة من فوق العجلة (القطاع ٠ تحت المؤشر لما العجلة على صفر)
  const SECTORS = ['seven', 'plum', 'melon', 'plum', 'melon', 'plum', 'melon', 'plum', 'melon']
  const WEIGHTS = [1, 1, 1, 1, 1, 1, 1, 1, 1] // تجريبي: كل قطاع نفس الاحتمال
  const CHIPS = [100, 500, 1000, 5000]
  const START = 10000, REFILL_BELOW = 100
  const TIMES = { sel: 12, spin: 4, show: 5 }
  const NAMES = { plum: 'برقوق', melon: 'بطيخ', seven: '77' }
  const SECTOR_DEG = 360 / SECTORS.length

  const sum = (o) => Object.keys(o || {}).reduce((a, k) => a + (o[k] | 0), 0)
  const isInt = (n) => typeof n === 'number' && Number.isSafeInteger(n)

  // u: رقم من ٠ لأقل من ١ → رقم القطاع
  function drawSector(u, weights) {
    const w = weights || WEIGHTS, total = w.reduce((a, b) => a + b, 0)
    let x = u * total
    for (let i = 0; i < w.length; i++) { if (x < w[i]) return i; x -= w[i] }
    return w.length - 1
  }
  function probabilities(weights) {
    const w = weights || WEIGHTS, total = w.reduce((a, b) => a + b, 0), out = { plum: 0, melon: 0, seven: 0 }
    SECTORS.forEach((s, i) => { out[s] += w[i] / total })
    return out
  }
  function expected(weights) { const p = probabilities(weights), out = {}; SYMBOLS.forEach((s) => { out[s] = p[s] * MULT[s] }); return out }
  // زاوية العجلة اللي بتخلي القطاع i تحت المؤشر الثابت فوق (turns لفات كاملة قبلها)
  function angleFor(i, turns) { return (turns | 0) * 360 + ((360 - i * SECTOR_DEG) % 360) }
  // القطاع اللي تحت المؤشر لزاوية معينة (عكس angleFor) — للتأكد إن المؤشر بيقف على نفس النتيجة
  function sectorAt(angle) { const a = ((angle % 360) + 360) % 360; return Math.round(((360 - a) % 360) / SECTOR_DEG) % SECTORS.length }
  // المكافأة = قيمة الرمز المطابق × المضاعف (شاملة القيمة الأصلية)
  function payout(alloc, symbol) {
    const v = (alloc && alloc[symbol]) | 0
    return { total: v > 0 ? v * MULT[symbol] : 0, staked: sum(alloc) }
  }
  function betError(balance, phase, symbol, chip) {
    if (phase !== 'open') return 'الاختيار قفل، استنى الجولة الجاية'
    if (SYMBOLS.indexOf(symbol) < 0) return 'اختار رمز'
    if (!isInt(chip) || CHIPS.indexOf(chip) < 0) return 'القيمة دي مش متاحة'
    if (!isInt(balance) || balance < chip) return 'رصيدك مش كفاية'
    return null
  }

  // ===== محفظة وجولة محلية (للمعاينة والاختبارات) =====
  function wallet(balance) { return { balance: isInt(balance) ? balance : START } }
  function round(k) { return { k: k | 0, phase: 'open', alloc: {}, sector: null, settled: false, result: null } }
  function bet(w, r, symbol, chip) {
    const e = betError(w.balance, r.phase, symbol, chip)
    if (e) throw new Error(e)
    w.balance -= chip
    r.alloc[symbol] = (r.alloc[symbol] | 0) + chip
    return w.balance
  }
  function cancel(w, r) {
    if (r.phase !== 'open') throw new Error('الجولة اتقفلت، مينفعش تلغي')
    const back = sum(r.alloc)
    if (!back) throw new Error('مفيش اختيار تلغيه')
    w.balance += back
    r.alloc = {}
    return back
  }
  // «كرر»: اختيارات الجولة اللي فاتت، بس لو الجولة الحالية فاضية والرصيد يكفي الكل (يا كله يا بلاش)
  function repeat(w, r, prev) {
    if (r.phase !== 'open') throw new Error('الاختيار قفل، استنى الجولة الجاية')
    if (sum(r.alloc) > 0) throw new Error('عندك اختيارات في الجولة دي خلاص')
    const need = sum(prev)
    if (!need) throw new Error('مفيش اختيارات سابقة')
    if (Object.keys(prev).some((s) => SYMBOLS.indexOf(s) < 0 || !isInt(prev[s]) || prev[s] < 0)) throw new Error('اختيارات غير صالحة')
    if (w.balance < need) throw new Error('رصيدك مش كفاية تكرر')
    w.balance -= need
    SYMBOLS.forEach((s) => { if (prev[s] > 0) r.alloc[s] = prev[s] })
    return need
  }
  function lock(r, u) {
    if (r.phase !== 'open') return r.sector
    r.phase = 'locked'
    r.sector = drawSector(u)
    return r.sector
  }
  function settle(w, r) {
    if (r.settled) return { dup: true, total: 0 }
    if (r.sector == null) throw new Error('لسه مفيش نتيجة')
    const res = payout(r.alloc, SECTORS[r.sector])
    w.balance += res.total
    r.settled = true
    r.phase = 'settled'
    r.result = res
    return res
  }
  function refillError(w, r) {
    if (w.balance >= REFILL_BELOW) return 'التجديد متاح لما رصيدك يقل عن ' + REFILL_BELOW
    if (r && (r.phase !== 'open' || sum(r.alloc) > 0)) return 'التجديد في الجولة المفتوحة ومن غير اختيار'
    return null
  }
  function refill(w, r) {
    const e = refillError(w, r)
    if (e) throw new Error(e)
    w.balance = START
    return w.balance
  }

  return { SYMBOLS, MULT, SECTORS, WEIGHTS, CHIPS, START, REFILL_BELOW, TIMES, NAMES, SECTOR_DEG, sum, drawSector, probabilities, expected, angleFor, sectorAt, payout, betError, wallet, round, bet, cancel, repeat, lock, settle, refillError, refill }
})
