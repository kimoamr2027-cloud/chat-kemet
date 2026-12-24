// 🎲 ملك النرد — القواعد الثابتة (دوال صافية من غير واجهة، بتتجرب لوحدها)
// ٣ نردات عادلة 1..6. العائد = قيمة التوقع × المضاعف (شامل الأصل). القيمة بتتخصم مرة واحدة عند التسجيل.

export const SMALL = 'small', BIG = 'big'
// مضاعف المجموع المحدد
export const SUM_MULT = { 4: 70, 17: 70, 5: 35, 16: 35, 6: 23, 15: 23, 7: 13, 14: 13, 8: 9, 13: 9, 9: 8, 12: 8, 10: 7, 11: 7 }
export const SIDE_MULT = 2
export const TRIPLE_MULT = 210
export const SUMS = Object.keys(SUM_MULT).map(Number).sort((a, b) => a - b)
export const TRIPLES = [1, 2, 3, 4, 5, 6]

// مفاتيح الخانات: small / big / s4..s17 / t1..t6
export const ALL_KEYS = [SMALL, BIG, ...SUMS.map((n) => `s${n}`), ...TRIPLES.map((n) => `t${n}`)]
export const validKey = (k) => ALL_KEYS.includes(k)

export const isTriple = (d) => d[0] === d[1] && d[1] === d[2]
export const total = (d) => d[0] + d[1] + d[2]

// المضاعف لخانة معيّنة مع نتيجة معيّنة (٠ = خسارة)
export function multFor(key, dice) {
  const tri = isTriple(dice), sum = total(dice)
  if (key === SMALL) return !tri && sum >= 4 && sum <= 10 ? SIDE_MULT : 0
  if (key === BIG) return !tri && sum >= 11 && sum <= 17 ? SIDE_MULT : 0
  if (key[0] === 's') { const n = Number(key.slice(1)); return !tri && n === sum ? SUM_MULT[n] || 0 : 0 }
  if (key[0] === 't') { const n = Number(key.slice(1)); return tri && dice[0] === n ? TRIPLE_MULT : 0 }
  return 0
}

// التسوية: bets = { key: amount } → { staked, returned, net, wins: { key: returned } }
export function settle(bets, dice) {
  let staked = 0, returned = 0
  const wins = {}
  for (const [k, v] of Object.entries(bets || {})) {
    if (!validKey(k) || !(v > 0)) continue
    staked += v
    const m = multFor(k, dice)
    if (m) { wins[k] = v * m; returned += v * m }
  }
  return { staked, returned, net: returned - staked, wins }
}

// الخانات الفايزة (للتظليل)
export const winningKeys = (dice) => ALL_KEYS.filter((k) => multFor(k, dice) > 0)

// 🎲 نرد عادل من مولد عشوائي آمن (CSPRNG) من غير تحيّز: بنرفض القيم اللي فوق أكبر مضاعف لـ ٦
export function fairDie(rand = defaultRand) {
  const LIMIT = 252 // 256 - (256 % 6) = 252 → 0..251 بالتساوي
  for (;;) { const b = rand(); if (b < LIMIT) return (b % 6) + 1 }
}
function defaultRand() {
  const a = new Uint8Array(1)
  globalThis.crypto.getRandomValues(a)
  return a[0]
}
export const rollDice = (rand) => [fairDie(rand), fairDie(rand), fairDie(rand)]
